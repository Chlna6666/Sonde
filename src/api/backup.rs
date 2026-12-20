use actix_web::{HttpRequest, HttpResponse, Responder, error as web_error, http::header, web};
use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tokio::io::AsyncWriteExt;

use crate::{
    database::{application_backup, backup_archive},
    error::AppError,
    services::{authentication, backup},
    state::AppState,
};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemSettingsResponse {
    pub timezone: String,
    pub locale: String,
    pub secure_cookie: bool,
    pub server_time: i64,
    pub version: &'static str,
    pub database_backend: &'static str,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateSystemSettingsRequest {
    pub timezone: Option<String>,
    pub locale: Option<String>,
}

/// Restore streams to a staging file, so the whole archive must be bounded: a per-record limit
/// alone still lets a client fill the disk one newline-delimited record at a time.
const MAX_RESTORE_BYTES: u64 = 2 * 1024 * 1024 * 1024;

pub fn configure(cfg: &mut web::ServiceConfig) {
    cfg.route(
        "/api/v1/admin/system/backup",
        web::get().to(export_system_backup),
    )
    .route(
        "/api/v1/admin/system/restore",
        web::post().to(restore_system_backup),
    )
    .route(
        "/api/v1/admin/system/settings",
        web::get().to(get_system_settings),
    )
    .route(
        "/api/v1/admin/system/settings",
        web::patch().to(update_system_settings),
    );
}

fn format_database_backend(backend: sea_orm::DbBackend) -> &'static str {
    match backend {
        sea_orm::DbBackend::Sqlite => "SQLite (WAL)",
        sea_orm::DbBackend::Postgres => "PostgreSQL",
        sea_orm::DbBackend::MySql => "MySQL",
        _ => "Custom",
    }
}

async fn get_system_settings(
    state: web::Data<Arc<AppState>>,
    req: HttpRequest,
) -> Result<impl Responder, AppError> {
    let installed = state.installed().await?;
    let user = authentication::authenticate(&installed, &req).await?;
    user.require("settings.manage", None)?;
    let now = chrono::Utc::now().timestamp_millis();
    let database_backend = format_database_backend(installed.database.get_database_backend());
    Ok(HttpResponse::Ok().json(SystemSettingsResponse {
        timezone: installed.config.timezone.clone(),
        locale: installed.config.locale.clone(),
        secure_cookie: installed.config.secure_cookie,
        server_time: now,
        version: crate::VERSION,
        database_backend,
    }))
}

async fn update_system_settings(
    state: web::Data<Arc<AppState>>,
    req: HttpRequest,
    body: web::Json<UpdateSystemSettingsRequest>,
) -> Result<impl Responder, AppError> {
    let installed = state.installed().await?;
    let user = authentication::authenticate_mutation(&installed, &req).await?;
    user.require("settings.manage", None)?;

    let payload = body.into_inner();
    let updated = state
        .get_ref()
        .as_ref()
        .update_installed_config(|cfg| {
            if let Some(tz) = payload.timezone
                && !tz.trim().is_empty()
            {
                cfg.timezone = tz.trim().to_string();
            }
            if let Some(loc) = payload.locale
                && !loc.trim().is_empty()
            {
                cfg.locale = loc.trim().to_string();
            }
        })
        .await?;

    crate::database::applications::audit_with_metadata(
        &installed.database,
        Some(&user.id),
        "system.settings_updated",
        "system",
        None,
        Some(serde_json::json!({
            "timezone": updated.timezone,
            "locale": updated.locale,
        })),
    )
    .await?;

    let now = chrono::Utc::now().timestamp_millis();
    let database_backend = format_database_backend(installed.database.get_database_backend());
    Ok(HttpResponse::Ok().json(SystemSettingsResponse {
        timezone: updated.timezone,
        locale: updated.locale,
        secure_cookie: updated.secure_cookie,
        server_time: now,
        version: crate::VERSION,
        database_backend,
    }))
}

pub(crate) async fn export_application(
    state: web::Data<Arc<AppState>>,
    req: HttpRequest,
    path: web::Path<String>,
) -> Result<impl Responder, AppError> {
    let installed = state.installed().await?;
    let user = authentication::authenticate(&installed, &req).await?;
    let app_id = crate::security::validate_safe_identifier("applicationId", &path.into_inner())?;
    let export_data = backup::export_application(&installed, &user, &app_id).await?;
    Ok(HttpResponse::Ok()
        .insert_header(("cache-control", "no-store"))
        .json(export_data))
}

pub(crate) async fn import_application(
    state: web::Data<Arc<AppState>>,
    req: HttpRequest,
    body: web::Json<application_backup::SingleAppExport>,
) -> Result<impl Responder, AppError> {
    let installed = state.installed().await?;
    let user = authentication::authenticate_mutation(&installed, &req).await?;
    let new_app_id = backup::import_application(&installed, &user, body.into_inner()).await?;
    Ok(HttpResponse::Created().json(serde_json::json!({
        "ok": true,
        "applicationId": new_app_id
    })))
}

async fn export_system_backup(
    state: web::Data<Arc<AppState>>,
    req: HttpRequest,
) -> Result<HttpResponse, AppError> {
    let installed = state.installed().await?;
    let user = authentication::authenticate(&installed, &req).await?;
    let stream = backup::export_system_backup(&installed, &user).await?;
    let body = stream.map(|chunk| {
        chunk.map(web::Bytes::from).map_err(|error| {
            tracing::error!(error = ?error, "backup export stream failed");
            web_error::ErrorInternalServerError("backup export stream failed")
        })
    });
    let date = chrono::Utc::now().format("%Y-%m-%d");

    Ok(HttpResponse::Ok()
        .insert_header(("content-type", backup_archive::CONTENT_TYPE))
        .insert_header(("cache-control", "no-store"))
        .insert_header((
            "content-disposition",
            format!(
                "attachment; filename=\"sonde-full-backup-{date}.{}\"",
                backup_archive::FILE_EXTENSION
            ),
        ))
        .streaming(body))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RestoreSystemBackupQuery {
    #[serde(default)]
    pub acknowledge_totp_reset: bool,
}

async fn restore_system_backup(
    state: web::Data<Arc<AppState>>,
    req: HttpRequest,
    query: web::Query<RestoreSystemBackupQuery>,
    mut body: web::Payload,
) -> Result<HttpResponse, AppError> {
    let installed = state.installed().await?;
    let user = authentication::authenticate_mutation(&installed, &req).await?;
    if declared_content_length(&req).is_some_and(|length| length > MAX_RESTORE_BYTES) {
        return Err(AppError::PayloadTooLarge);
    }

    // NamedTempFile owns deletion. The async handle returned by reopen writes to the same inode,
    // while the guard keeps the path alive for the validation and restore passes.
    // Keep large restore uploads on the configured data volume. The official container mounts
    // /tmp as tmpfs, so using the process-global temp directory would turn a bounded 2 GiB
    // restore into an avoidable memory/OOM risk.
    let staging = tempfile::NamedTempFile::new_in(&state.runtime.data_dir)
        .map_err(|error| AppError::internal("create backup restore staging file", error))?;
    let staging_file = staging
        .reopen()
        .map_err(|error| AppError::internal("reopen backup restore staging file", error))?;
    let mut staging_file = tokio::fs::File::from_std(staging_file);
    let mut current_record_bytes = 0_usize;
    let mut total_bytes = 0_u64;

    while let Some(chunk) = body.next().await {
        let chunk = chunk.map_err(|error| {
            AppError::Validation(format!("backup upload was interrupted: {error}"))
        })?;
        total_bytes = total_bytes.saturating_add(chunk.len() as u64);
        if total_bytes > MAX_RESTORE_BYTES {
            return Err(AppError::PayloadTooLarge);
        }
        for byte in chunk.as_ref() {
            if *byte == b'\n' {
                current_record_bytes = 0;
            } else {
                current_record_bytes = current_record_bytes.saturating_add(1);
                if current_record_bytes > backup_archive::MAX_RECORD_BYTES {
                    return Err(AppError::PayloadTooLarge);
                }
            }
        }
        staging_file
            .write_all(&chunk)
            .await
            .map_err(|error| AppError::internal("write backup restore staging file", error))?;
    }
    staging_file
        .flush()
        .await
        .map_err(|error| AppError::internal("flush backup restore staging file", error))?;
    staging_file
        .sync_all()
        .await
        .map_err(|error| AppError::internal("sync backup restore staging file", error))?;
    drop(staging_file);

    let restored = backup::restore_system_backup(
        &installed,
        &user,
        staging.path(),
        query.acknowledge_totp_reset,
    )
    .await?;
    Ok(HttpResponse::Ok().json(serde_json::json!({
        "ok": true,
        "restoredRecords": restored,
        "formatVersion": backup_archive::FORMAT_VERSION,
    })))
}

fn declared_content_length(request: &HttpRequest) -> Option<u64> {
    request
        .headers()
        .get(header::CONTENT_LENGTH)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.trim().parse::<u64>().ok())
}
