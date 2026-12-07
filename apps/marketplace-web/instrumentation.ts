/** JOBKIX R3: additively initializes an in-process scheduler, disabled in DB until activated. */
export async function register(){
 if(process.env.NEXT_RUNTIME==='nodejs'&&process.env.NODE_ENV==='production'){
  const mod=await import('./angelcare-marketplace/jobkix/supply/r3/scheduler');
  mod.startJobkixSupplyScheduler();
  const fx=await import('./angelcare-marketplace/one-world-currency/fx-scheduler');
  fx.startOneWorldFxScheduler();
  const customerMail=await import('./angelcare-marketplace/customer-commerce/communication-r2/worker');
  customerMail.startCustomerCommunicationR2();
  if(process.env.ANGELCARE_EMAILING_CENTER_R7_ENABLED==='true'){
   const native=await import('./angelcare-marketplace/emailing-center/native-lanes');
   native.startR7NativeLanes();
  }
  if(process.env.ANGELCARE_EMAILING_CENTER_R7_CAMPAIGNS_ENABLED==='true'){
   const campaign=await import('./angelcare-marketplace/emailing-center/campaign-worker');
   campaign.startR7CampaignLane();
  }
  // Separate explicit opt-in: this drains the existing SHARED Auth email ledger.
  if(process.env.ANGELCARE_AUTH_EMAIL_INLINE_ENABLED==='true'){
   const mail=await import('./angelcare-marketplace/customer-commerce/auth-email-native/inline-runner');
   mail.startAngelcareAuthEmailInline();
  }
 }
}
