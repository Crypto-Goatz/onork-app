-- 2026-12-13 security sweep (onork-app). Policies NAMED for the service role were
-- granted TO public with USING (true), so the public anon key could read and write
-- every row. The service role bypasses RLS and never needed them. Scope them to
-- service_role; give admin-named ones to signed-in admins; tighten owner policies.

create or replace function public.sec_is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and (p.is_admin = true or p.role in ('admin','superadmin')))
$$;
revoke all on function public.sec_is_admin() from public;
grant execute on function public.sec_is_admin() to authenticated, service_role;

alter policy "svc_notifs" on public.admin_notifications to service_role;
alter policy "svc_todos" on public.admin_todos to service_role;
alter policy "Service role full access" on public.affiliate_referrals to service_role;
alter policy "Service role full access on ai_interactions" on public.ai_interactions to service_role;
alter policy "Service role full access on automated_posts" on public.automated_posts to service_role;
alter policy "Service role full access on subscribers" on public.blog_subscribers to service_role;
alter policy "service_all" on public.campaign_contact_progress to service_role;
alter policy "service_all" on public.campaign_sequences to service_role;
alter policy "service_role_all" on public.chat_sessions to service_role;
alter policy "personas_service_all" on public.community_personas to service_role;
alter policy "posts_service_all" on public.community_posts to service_role;
alter policy "threads_service_all" on public.community_threads to service_role;
alter policy "Service role full access on console_executions" on public.console_executions to service_role;
alter policy "service_role_all" on public.crm_agent_workflows to service_role;
alter policy "service_role_all" on public.crm_integrations to service_role;
alter policy "Service role only" on public.crm_provision_queue to service_role;
alter policy "service_role_all" on public.crm_webhook_inbound to service_role;
alter policy "service_role_all" on public.crm_workflow_runs to service_role;
alter policy "Service role full access on cucia_segment_model" on public.cucia_segment_model to service_role;
alter policy "Service role full access" on public.custom_catalog_services to service_role;
alter policy "daily_recaps_service" on public.daily_recaps to service_role;
alter policy "Service role full access" on public.device_codes to service_role;
alter policy "Service role full access" on public.ecosystem_users to service_role;
alter policy "Service role patterns" on public.exec_ai_patterns to service_role;
alter policy "Service role contacts" on public.exec_contacts to service_role;
alter policy "Service role formulas" on public.exec_formulas to service_role;
alter policy "Service role orbits" on public.exec_orbits to service_role;
alter policy "Service role history" on public.exec_score_history to service_role;
alter policy "Service role vars" on public.exec_variables to service_role;
alter policy "Service role full access" on public.hipaa_assessments to service_role;
alter policy "Service role full access on integration_requests" on public.integration_requests to service_role;
alter policy "service_role_intel_alerts" on public.intel_alerts to service_role;
alter policy "service_role_intel_findings" on public.intel_findings to service_role;
alter policy "service_role_intel_scans" on public.intel_scans to service_role;
alter policy "service_role_intel_watchlist" on public.intel_watchlist to service_role;
alter policy "Service role full access" on public.lessons to service_role;
alter policy "Service role full access on linkedin_members" on public.linkedin_members to service_role;
alter policy "Service role full access on linkedin_tool_calls" on public.linkedin_tool_calls to service_role;
alter policy "service_all" on public.location_agent_config to service_role;
alter policy "service_all" on public.location_branding to service_role;
alter policy "service_all" on public.location_knowledge_bases to service_role;
alter policy "Service role full access on lvos_selections" on public.lvos_selections to service_role;
alter policy "Service role full access on lvos_variant_performance" on public.lvos_variant_performance to service_role;
alter policy "Service role full access on lvos_variants" on public.lvos_variants to service_role;
alter policy "Service role full access on executions" on public.marketplace_executions to service_role;
alter policy "Service role full access on installations" on public.marketplace_installations to service_role;
alter policy "Service role full access on triggers" on public.marketplace_triggers to service_role;
alter policy "Service role manages registry" on public.mcp_registry_servers to service_role;
alter policy "Service role manages NDAs" on public.nda_signatures to service_role;
alter policy "Service role full access on content queue" on public.persona_content_queue to service_role;
alter policy "persona_conversations_service_all" on public.persona_conversations to service_role;
alter policy "Service role manages topic seeds" on public.persona_topic_seeds to service_role;
alter policy "service_all" on public.provision_pipeline to service_role;
alter policy "Service role full access" on public.reddit_content to service_role;
alter policy "Service role full access" on public.reddit_engagement to service_role;
alter policy "Service role full access" on public.reddit_opportunities to service_role;
alter policy "Service role full access" on public.reddit_weights to service_role;
alter policy "scan_orders_service" on public.scan_orders to service_role;
alter policy "service_all" on public.security_alerts to service_role;
alter policy "service_all" on public.security_key_health to service_role;
alter policy "service_all" on public.security_scans to service_role;
alter policy "Service role manages slack" on public.slack_installations to service_role;
alter policy "Service role full access on store_listings" on public.store_listings to service_role;
alter policy "Service role full access on store_purchases" on public.store_purchases to service_role;
alter policy "task_sync_log_service" on public.task_sync_log to service_role;
alter policy "unified_tasks_service" on public.unified_tasks to service_role;
alter policy "vault_files_service_all" on public.user_vault_files to service_role;
alter policy "service_all" on public.vault_ai_preferences to service_role;
alter policy "service_all" on public.vault_business_info to service_role;
alter policy "service_all" on public.vault_completion to service_role;
alter policy "service_all" on public.vault_services to service_role;
alter policy "service_all" on public.vault_tracking to service_role;
alter policy "service_all" on public.vault_workflows to service_role;
alter policy "Service role full access" on public.verified_searches to service_role;
alter policy "Service role manages VIP" on public.vip_accounts to service_role;
alter policy "service_all" on public.vip_whitelist to service_role;
alter policy "service_role_all" on public.wpsxo_licenses to service_role;

drop policy if exists "Admin full access on blog_posts" on public.blog_posts;
create policy "blog_posts_admin_all" on public.blog_posts for all to authenticated using (public.sec_is_admin()) with check (public.sec_is_admin());
create policy "blog_posts_service_all" on public.blog_posts for all to service_role using (true) with check (true);
drop policy if exists "Admin full access on qa_content" on public.qa_content;
create policy "qa_content_admin_all" on public.qa_content for all to authenticated using (public.sec_is_admin()) with check (public.sec_is_admin());
create policy "qa_content_service_all" on public.qa_content for all to service_role using (true) with check (true);
drop policy if exists "Admin full access on qa_distributions" on public.qa_distributions;
create policy "qa_distributions_admin_all" on public.qa_distributions for all to authenticated using (public.sec_is_admin()) with check (public.sec_is_admin());
create policy "qa_distributions_service_all" on public.qa_distributions for all to service_role using (true) with check (true);
drop policy if exists "Admin full access on qa_platforms" on public.qa_platforms;
create policy "qa_platforms_admin_all" on public.qa_platforms for all to authenticated using (public.sec_is_admin()) with check (public.sec_is_admin());
create policy "qa_platforms_service_all" on public.qa_platforms for all to service_role using (true) with check (true);
drop policy if exists "Admin full access on seo_actions" on public.seo_actions;
create policy "seo_actions_admin_all" on public.seo_actions for all to authenticated using (public.sec_is_admin()) with check (public.sec_is_admin());
create policy "seo_actions_service_all" on public.seo_actions for all to service_role using (true) with check (true);
drop policy if exists "Admin full access on seo_pages" on public.seo_pages;
create policy "seo_pages_admin_all" on public.seo_pages for all to authenticated using (public.sec_is_admin()) with check (public.sec_is_admin());
create policy "seo_pages_service_all" on public.seo_pages for all to service_role using (true) with check (true);
drop policy if exists "Admin full access on seo_runs" on public.seo_runs;
create policy "seo_runs_admin_all" on public.seo_runs for all to authenticated using (public.sec_is_admin()) with check (public.sec_is_admin());
create policy "seo_runs_service_all" on public.seo_runs for all to service_role using (true) with check (true);
drop policy if exists "Admin full access on seo_weights" on public.seo_weights;
create policy "seo_weights_admin_all" on public.seo_weights for all to authenticated using (public.sec_is_admin()) with check (public.sec_is_admin());
create policy "seo_weights_service_all" on public.seo_weights for all to service_role using (true) with check (true);

create policy "blog_posts_published_read" on public.blog_posts for select to anon, authenticated using (status = 'published');
create policy "hipaa_assessments_admin_read" on public.hipaa_assessments for select to authenticated using (public.sec_is_admin());

-- Signed-in users could read every row of these.
drop policy if exists "auth_read_integrations" on public.crm_integrations;
create policy "crm_integrations_admin_read" on public.crm_integrations for select to authenticated using (public.sec_is_admin());
drop policy if exists "auth_read_runs" on public.crm_workflow_runs;
create policy "crm_workflow_runs_admin_read" on public.crm_workflow_runs for select to authenticated using (public.sec_is_admin());
drop policy if exists "brand_profiles_all" on public.brand_profiles;
create policy "brand_profiles_own" on public.brand_profiles for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "crew_agents_all" on public.crew_agents;
create policy "crew_agents_own" on public.crew_agents for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "crew_runs_all" on public.crew_runs;
create policy "crew_runs_own" on public.crew_runs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Paid things are granted by the server after payment, never by the buyer.
drop policy if exists "Users insert own purchases" on public.store_purchases;
drop policy if exists "installed_apps_own" on public.user_installed_apps;
create policy "installed_apps_own_read" on public.user_installed_apps for select to authenticated using (auth.uid() = user_id);
create policy "installed_apps_own_delete" on public.user_installed_apps for delete to authenticated using (auth.uid() = user_id);
drop policy if exists "cro9_sites_owner" on public.cro9_sites;
create policy "cro9_sites_owner_read" on public.cro9_sites for select to authenticated using (auth.uid() = user_id);
-- Caps and permissions on the bot are set through the API, which validates them.
drop policy if exists "owners_update_own_config" on public.conversation_ai_config;

-- Nobody signed out needs another person's email, billing id or CRM location.
revoke select (email, stripe_customer_id, crm_location_id) on public.profiles from anon;
