import type { Knex } from 'knex';

/**
 * Seed the fixed api_users row that the MCP service-token path authenticates
 * as (see docs/mcp-service-token.md). The service principal is not created via
 * the OAuth invite flow, so it must exist up front — otherwise the NOT NULL FK
 * mcp_usage_events.api_user_id -> api_users.id rejects every gateway call and
 * usage goes untracked.
 *
 * Also widens the tier CHECK constraint to allow the dedicated 'service' tier
 * so gateway traffic is trivially distinguishable in the usage dashboards.
 *
 * The row is inert without MCP_SERVICE_TOKEN set: nothing can authenticate as
 * it (no google_id, and the bypass is disabled when the secret is empty).
 */

const SERVICE_GATEWAY_USER_ID = '00000000-0000-4000-8000-000000000001';

export async function up(knex: Knex): Promise<void> {
  await knex.raw('ALTER TABLE api_users DROP CONSTRAINT IF EXISTS api_users_tier_check');
  await knex.raw(
    `ALTER TABLE api_users ADD CONSTRAINT api_users_tier_check CHECK (tier IN ('beta', 'free', 'pro', 'service'))`,
  );

  await knex('api_users')
    .insert({
      id: SERVICE_GATEWAY_USER_ID,
      email: 'service@discovery-gateway',
      name: 'Discovery Gateway (service)',
      is_active: true,
      tier: 'service',
      monthly_quota: null,
    })
    .onConflict('id')
    .ignore();
}

export async function down(knex: Knex): Promise<void> {
  await knex('api_users').where({ id: SERVICE_GATEWAY_USER_ID }).del();

  await knex.raw('ALTER TABLE api_users DROP CONSTRAINT IF EXISTS api_users_tier_check');
  await knex.raw(
    `ALTER TABLE api_users ADD CONSTRAINT api_users_tier_check CHECK (tier IN ('beta', 'free', 'pro'))`,
  );
}
