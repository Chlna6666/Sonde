use sha2::{Digest, Sha256};

use crate::{
    auth,
    database::{application_delete, applications as application_store},
    domain::{outbound, permission},
    error::AppError,
    services::authentication::AuthenticatedUser,
    state::InstalledState,
};

pub use super::application_models::{
    ApiKeyDetail, AppMemberSummary, ApplicationSummary, EnvironmentSummary, PublicApplicationInfo,
    UpdateApplicationParams,
};

pub async fn list(
    installed: &InstalledState,
    user: &AuthenticatedUser,
) -> Result<Vec<ApplicationSummary>, AppError> {
    let is_admin = user.is_unscoped_admin();
    let records =
        application_store::list_applications(&installed.database, Some(&user.id), is_admin).await?;
    Ok(records.into_iter().map(map_application).collect())
}

pub async fn public_by_slug(
    installed: &InstalledState,
    slug: &str,
) -> Result<Option<PublicApplicationInfo>, AppError> {
    Ok(
        application_store::get_public_application_by_slug(&installed.database, slug)
            .await?
            .map(map_public_application),
    )
}

pub async fn list_environments(
    installed: &InstalledState,
    user: &AuthenticatedUser,
    application_id: &str,
) -> Result<Vec<EnvironmentSummary>, AppError> {
    ensure_app_access(&installed.database, user, application_id, false).await?;
    let records = application_store::list_environments(&installed.database, application_id).await?;
    Ok(records.into_iter().map(map_environment).collect())
}

pub async fn create(
    installed: &InstalledState,
    user: &AuthenticatedUser,
    name: &str,
    slug: &str,
) -> Result<(String, String), AppError> {
    user.require("apps.create", None)?;
    validate_application(name, slug)?;
    let created =
        application_store::create_application(&installed.database, name, slug, Some(&user.id))
            .await?;
    // The creator's access is an ordinary role binding. Removing it later must revoke access,
    // which is only true while authorization never derives from `owner_user_id`.
    application_store::grant_application_access(
        &installed.database,
        &created.0,
        &user.id,
        "Manager",
    )
    .await?;
    application_store::audit_with_metadata(
        &installed.database,
        Some(&user.id),
        "application.created",
        "application",
        Some(&created.0),
        Some(serde_json::json!({
            "name": name,
            "slug": slug,
        })),
    )
    .await?;
    Ok(created)
}

pub async fn list_keys(
    installed: &InstalledState,
    user: &AuthenticatedUser,
    application_id: &str,
) -> Result<Vec<ApiKeyDetail>, AppError> {
    ensure_app_access(&installed.database, user, application_id, false).await?;
    let records = application_store::list_api_keys(&installed.database, application_id).await?;
    Ok(records.into_iter().map(map_api_key).collect())
}

pub async fn create_key(
    installed: &InstalledState,
    user: &AuthenticatedUser,
    application_id: &str,
    environment_id: &str,
    name: &str,
    scopes: &[String],
) -> Result<String, AppError> {
    ensure_app_access(&installed.database, user, application_id, true).await?;
    if name.trim().is_empty() || scopes.is_empty() {
        return Err(AppError::Validation(
            "key name and scopes are required".into(),
        ));
    }
    if !application_store::environment_belongs_to_application(
        &installed.database,
        application_id,
        environment_id,
    )
    .await?
    {
        return Err(AppError::Validation(
            "the selected application environment does not exist".into(),
        ));
    }
    let raw_key = format!("sonde_{}", auth::random_token(32));
    let prefix = raw_key.chars().take(12).collect::<String>();
    let hash = hex::encode(Sha256::digest(raw_key.as_bytes()));
    let id = application_store::create_api_key(
        &installed.database,
        application_id,
        environment_id,
        name,
        &hash,
        &prefix,
        scopes,
    )
    .await?;
    application_store::audit_with_metadata(
        &installed.database,
        Some(&user.id),
        "api_key.created",
        "api_key",
        Some(&id),
        Some(serde_json::json!({
            "name": name,
            "scopes": scopes,
            "applicationId": application_id,
        })),
    )
    .await?;
    Ok(raw_key)
}

pub async fn revoke_key(
    installed: &InstalledState,
    user: &AuthenticatedUser,
    application_id: &str,
    key_id: &str,
) -> Result<(), AppError> {
    ensure_app_access(&installed.database, user, application_id, true).await?;
    let key_name = application_store::get_api_key(&installed.database, application_id, key_id)
        .await
        .ok()
        .flatten()
        .map(|k| k.name);
    let revoked =
        application_store::revoke_api_key(&installed.database, application_id, key_id).await?;
    if !revoked {
        return Err(AppError::NotFound);
    }
    application_store::audit_with_metadata(
        &installed.database,
        Some(&user.id),
        "api_key.revoked",
        "api_key",
        Some(key_id),
        Some(serde_json::json!({
            "name": key_name,
            "applicationId": application_id,
        })),
    )
    .await?;
    Ok(())
}

pub async fn delete_key(
    installed: &InstalledState,
    user: &AuthenticatedUser,
    application_id: &str,
    key_id: &str,
) -> Result<(), AppError> {
    ensure_app_access(&installed.database, user, application_id, true).await?;
    let key_name = application_store::get_api_key(&installed.database, application_id, key_id)
        .await
        .ok()
        .flatten()
        .map(|k| k.name);
    let deleted =
        application_store::delete_api_key(&installed.database, application_id, key_id).await?;
    if !deleted {
        return Err(AppError::NotFound);
    }
    application_store::audit_with_metadata(
        &installed.database,
        Some(&user.id),
        "api_key.deleted",
        "api_key",
        Some(key_id),
        Some(serde_json::json!({
            "name": key_name,
            "applicationId": application_id,
        })),
    )
    .await?;
    Ok(())
}

pub async fn clear_revoked_keys(
    installed: &InstalledState,
    user: &AuthenticatedUser,
    application_id: &str,
) -> Result<u64, AppError> {
    ensure_app_access(&installed.database, user, application_id, true).await?;
    let count =
        application_store::delete_revoked_api_keys(&installed.database, application_id).await?;
    application_store::audit_with_metadata(
        &installed.database,
        Some(&user.id),
        "api_key.cleared_revoked",
        "application",
        Some(application_id),
        Some(serde_json::json!({
            "count": count,
            "applicationId": application_id,
        })),
    )
    .await?;
    Ok(count)
}

pub async fn regenerate_key(
    installed: &InstalledState,
    user: &AuthenticatedUser,
    application_id: &str,
    key_id: &str,
) -> Result<String, AppError> {
    ensure_app_access(&installed.database, user, application_id, true).await?;
    let old_key = application_store::get_api_key(&installed.database, application_id, key_id)
        .await?
        .ok_or(AppError::NotFound)?;
    if !application_store::environment_belongs_to_application(
        &installed.database,
        application_id,
        &old_key.environment_id,
    )
    .await?
    {
        return Err(AppError::Conflict(
            "API key references an environment outside its application".into(),
        ));
    }

    let _ = application_store::revoke_api_key(&installed.database, application_id, key_id).await?;

    let raw_key = format!("sonde_{}", auth::random_token(32));
    let prefix = raw_key.chars().take(12).collect::<String>();
    let hash = hex::encode(Sha256::digest(raw_key.as_bytes()));
    let new_id = application_store::create_api_key(
        &installed.database,
        application_id,
        &old_key.environment_id,
        &format!(
            "{} (Regenerated)",
            old_key.name.trim_end_matches(" (Regenerated)")
        ),
        &hash,
        &prefix,
        &old_key.scopes,
    )
    .await?;

    application_store::audit_with_metadata(
        &installed.database,
        Some(&user.id),
        "api_key.regenerated",
        "api_key",
        Some(&new_id),
        Some(serde_json::json!({
            "name": old_key.name,
            "applicationId": application_id,
        })),
    )
    .await?;
    Ok(raw_key)
}

pub async fn update(
    installed: &InstalledState,
    user: &AuthenticatedUser,
    application_id: &str,
    params: UpdateApplicationParams<'_>,
) -> Result<(), AppError> {
    ensure_app_access(&installed.database, user, application_id, true).await?;
    validate_application(params.name, params.slug)?;
    validate_optional_public_url(params.github_url.as_ref())?;
    validate_optional_public_url(params.website_url.as_ref())?;
    application_store::update_application(
        &installed.database,
        application_id,
        application_store::UpdateApplicationParams {
            name: params.name,
            slug: params.slug,
            retention_days: params.retention_days.clamp(0, 36500),
            is_public: params.is_public,
            description: params.description,
            github_url: params.github_url,
            website_url: params.website_url,
            custom_header: params.custom_header,
        },
    )
    .await?;
    application_store::audit_with_metadata(
        &installed.database,
        Some(&user.id),
        "application.updated",
        "application",
        Some(application_id),
        Some(serde_json::json!({
            "name": params.name,
            "slug": params.slug,
        })),
    )
    .await?;
    Ok(())
}

pub async fn delete(
    installed: &InstalledState,
    user: &AuthenticatedUser,
    application_id: &str,
) -> Result<(), AppError> {
    ensure_app_access(&installed.database, user, application_id, true).await?;
    let app = application_store::get_application(&installed.database, application_id)
        .await
        .ok()
        .flatten();
    application_delete::delete_application_exact(&installed.database, application_id).await?;
    application_store::audit_with_metadata(
        &installed.database,
        Some(&user.id),
        "application.deleted",
        "application",
        Some(application_id),
        Some(serde_json::json!({
            "name": app.as_ref().map(|a| &a.name),
            "slug": app.as_ref().map(|a| &a.slug),
        })),
    )
    .await?;
    Ok(())
}

pub async fn list_members(
    installed: &InstalledState,
    user: &AuthenticatedUser,
    application_id: &str,
) -> Result<Vec<AppMemberSummary>, AppError> {
    ensure_app_access(&installed.database, user, application_id, false).await?;
    let records =
        application_store::list_application_members(&installed.database, application_id).await?;
    Ok(records.into_iter().map(map_member).collect())
}

pub async fn grant_member(
    installed: &InstalledState,
    user: &AuthenticatedUser,
    application_id: &str,
    target_user_id: &str,
    role: &str,
) -> Result<(), AppError> {
    ensure_app_access(&installed.database, user, application_id, true).await?;
    if !permission::is_assignable_application_role(role) {
        return Err(AppError::Validation(
            "application members must use Manager, Analyst, or Viewer".into(),
        ));
    }
    application_store::grant_application_access(
        &installed.database,
        application_id,
        target_user_id,
        role,
    )
    .await?;
    application_store::audit_with_metadata(
        &installed.database,
        Some(&user.id),
        "application.member_granted",
        "application",
        Some(application_id),
        Some(serde_json::json!({
            "targetUserId": target_user_id,
            "role": role,
            "applicationId": application_id,
        })),
    )
    .await?;
    Ok(())
}

pub async fn revoke_member(
    installed: &InstalledState,
    user: &AuthenticatedUser,
    application_id: &str,
    target_user_id: &str,
) -> Result<(), AppError> {
    ensure_app_access(&installed.database, user, application_id, true).await?;
    application_store::revoke_application_access(
        &installed.database,
        application_id,
        target_user_id,
    )
    .await?;
    application_store::audit_with_metadata(
        &installed.database,
        Some(&user.id),
        "application.member_revoked",
        "application",
        Some(application_id),
        Some(serde_json::json!({
            "targetUserId": target_user_id,
            "applicationId": application_id,
        })),
    )
    .await?;
    Ok(())
}

pub async fn ensure_app_access(
    database: &sea_orm::DatabaseConnection,
    user: &AuthenticatedUser,
    application_id: &str,
    write: bool,
) -> Result<(), AppError> {
    if user.is_unscoped_admin() {
        return Ok(());
    }
    if application_store::get_application(database, application_id)
        .await?
        .is_none()
    {
        return Err(AppError::NotFound);
    }
    // Authorization comes exclusively from role bindings; `owner_user_id` is not an immutable
    // grant, so removing the creator from an application actually revokes their access.
    if write {
        user.require("apps.manage", Some(application_id))?;
    } else {
        user.require("apps.read", Some(application_id))?;
    }
    Ok(())
}

fn validate_optional_public_url(value: Option<&Option<String>>) -> Result<(), AppError> {
    let Some(Some(url)) = value else {
        return Ok(());
    };
    if url.trim().is_empty() {
        return Ok(());
    }
    outbound::validate_public_link(url).map_err(|message| AppError::Validation(message.into()))
}

fn validate_application(name: &str, slug: &str) -> Result<(), AppError> {
    if name.trim().is_empty() || name.len() > 80 {
        return Err(AppError::Validation(
            "application name must be 1..80 bytes".into(),
        ));
    }
    if slug.len() < 2
        || slug.len() > 64
        || !slug
            .bytes()
            .all(|byte| byte.is_ascii_lowercase() || byte.is_ascii_digit() || byte == b'-')
    {
        return Err(AppError::Validation(
            "slug must contain lowercase letters, numbers, or hyphens".into(),
        ));
    }
    Ok(())
}

fn map_application(record: application_store::ApplicationSummary) -> ApplicationSummary {
    ApplicationSummary {
        id: record.id,
        name: record.name,
        slug: record.slug,
        retention_days: record.retention_days,
        owner_user_id: record.owner_user_id,
        is_public: record.is_public,
        description: record.description,
        github_url: record.github_url,
        website_url: record.website_url,
        custom_header: record.custom_header,
        created_at: record.created_at,
    }
}

fn map_public_application(
    record: application_store::PublicApplicationInfo,
) -> PublicApplicationInfo {
    PublicApplicationInfo {
        id: record.id,
        name: record.name,
        slug: record.slug,
        is_public: record.is_public,
        description: record.description,
        github_url: record.github_url,
        website_url: record.website_url,
        custom_header: record.custom_header,
        created_at: record.created_at,
    }
}

fn map_environment(record: application_store::EnvironmentSummary) -> EnvironmentSummary {
    EnvironmentSummary {
        id: record.id,
        application_id: record.application_id,
        name: record.name,
        slug: record.slug,
    }
}

fn map_member(record: application_store::AppMemberSummary) -> AppMemberSummary {
    AppMemberSummary {
        user_id: record.user_id,
        username: record.username,
        email: record.email,
        role: record.role,
        granted_at: record.granted_at,
    }
}

fn map_api_key(record: application_store::ApiKeyDetail) -> ApiKeyDetail {
    ApiKeyDetail {
        id: record.id,
        application_id: record.application_id,
        environment_id: record.environment_id,
        environment_name: record.environment_name,
        name: record.name,
        key_prefix: record.key_prefix,
        scopes: record.scopes,
        expires_at: record.expires_at,
        last_used_at: record.last_used_at,
        revoked_at: record.revoked_at,
        created_at: record.created_at,
        is_active: record.is_active,
    }
}
