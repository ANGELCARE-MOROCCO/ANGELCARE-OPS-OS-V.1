-- Production diagnostics, no writes and no source/mission state changes.
begin read only;
select jsonb_build_object(
 'database',current_database(),'observedAt',now(),
 'robotControl',(select jsonb_build_object('version',version,'settings',settings) from public.jobkix_robot_control where id=1),
 'robotStates',(select coalesce(jsonb_object_agg(state,n),'{}'::jsonb) from (select state,count(*) n from public.jobkix_supply_missions where robot_recipe_id is not null group by state) q),
 'sources',(select jsonb_build_object('total',count(*),'enabled',count(*) filter(where enabled and approved and archived_at is null),'browser',count(*) filter(where kind='browser')) from public.jobkix_supply_sources),
 'vacancies',(select jsonb_build_object('total',count(*),'published',count(*) filter(where state='published'),'countries',count(distinct country) filter(where state='published')) from public.jobkix_supply_vacancies),
 'databaseConnections',(select jsonb_build_object('total',count(*),'active',count(*) filter(where state='active'),'idle',count(*) filter(where state='idle'),'max',current_setting('max_connections')) from pg_stat_activity where datname=current_database()),
 'databaseStats',(select to_jsonb(s) from (select blks_read,blks_hit,xact_commit,xact_rollback,temp_bytes,deadlocks,stats_reset from pg_stat_database where datname=current_database()) s),
 'r25Indexes',(select coalesce(jsonb_agg(jsonb_build_object('name',indexrelid::regclass::text,'valid',indisvalid,'ready',indisready)),'[]') from pg_index where indexrelid::regclass::text like '%jobkix_r25_%'),
 'databaseSizeBytes',pg_database_size(current_database())
) as r25_capacity_audit;
rollback;
