-- CI ONLY: minimal projections of the native schemas, never run in production.
CREATE TABLE public.angelcare_marketplace_public_inquiries(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),public_reference text,source_route text,locale text,email text,consent_granted_at timestamptz);
CREATE TABLE public.angelcare360_operator_email_messages(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),message_reference text UNIQUE,direction text,thread_key text,mailbox_key text,mailbox_email text,subject text,body_text text,sender_email text,recipient_emails jsonb,status text,delivery_state text,related_entity_type text,related_entity_id uuid,classification text,metadata jsonb);
CREATE TABLE public.ac_kidflix_documents_subscriptions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),home_id uuid,email text,locale text,status text,updated_at timestamptz DEFAULT now());
CREATE TABLE public.angelcare_marketplace_customer_accounts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),auth_user_id uuid,public_reference text,status text,email_verified_at timestamptz,display_name text,phone text);
CREATE TABLE public.angelcare_marketplace_journeys(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_user_id uuid,customer_account_id uuid,journey_type text,status text,public_reference text,scheduled_start_at timestamptz);
CREATE TABLE public.ac_customer_mail_r2(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),event_key text UNIQUE,event_type text,customer_id uuid,context jsonb,state text DEFAULT 'queued',available_at timestamptz DEFAULT now());
CREATE FUNCTION public.ac_customer_mail_enqueue_r2(k text,e text,c uuid,p jsonb) RETURNS void LANGUAGE sql AS $fn$
 INSERT INTO public.ac_customer_mail_r2(event_key,event_type,customer_id,context) VALUES(k,e,c,p) ON CONFLICT(event_key) DO NOTHING;
$fn$;

ALTER TABLE public.angelcare360_operator_email_messages ADD COLUMN provider_message_id text, ADD COLUMN in_reply_to text, ADD COLUMN client_id uuid, ADD COLUMN contact_id uuid, ADD COLUMN tenant_id uuid, ADD COLUMN received_at timestamptz, ADD COLUMN created_at timestamptz DEFAULT now(), ADD COLUMN attachments jsonb DEFAULT '[]';
CREATE TABLE public.email_os_core_inbox(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),from_email text,subject text,created_at timestamptz DEFAULT now(),raw jsonb);
