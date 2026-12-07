/* Luxo Nail Spa – Wicker Park: the one place this site's Salon Genie wiring lives.
   Leave BUSINESS_ID empty and the tip page, careers form and chat run in DEMO
   mode with sample data (nothing is sent anywhere). Fill in Luxo's own
   Salon Genie business id and assistant key to go live. Never put another
   salon's id here: tips and job applications would go to that salon. */
window.LUXO = {
  BUSINESS_ID: '',            // Luxo's Salon Genie business id (uuid)
  ASSISTANT_KEY: '',          // salon_key from salon.assistant_resolve for the chat
  ASSISTANT_NAME: 'Lux',      // the chat assistant's name
  SALON_NAME: 'Luxo Nail Spa',
  LOCATION: 'Wicker Park',
  PHONE: '773-697-3198',
  PHONE_TEL: '+17736973198',
  EMAIL: 'luxonailspawickerpark@gmail.com',
  ADDRESS: '1300 N Ashland Ave, Suite 119, Chicago, IL 60622',
  HOURS: 'Mon–Sat 9 AM–8 PM · Sun 9 AM–7 PM',
  BOOKING_URL: 'https://booking.spacepos.net/?id=rOJo!UgbRHU=',
  SUPABASE_URL: 'https://pbojacnagutipfhcxltj.supabase.co'
};
window.LUXO.DEMO = !window.LUXO.BUSINESS_ID;
