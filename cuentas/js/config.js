/* Conexión con Supabase: el mismo proyecto que el resto de Enlaza Studio (misma cuenta).
   La clave «anon» es pública por diseño; lo que protege los datos son las reglas por negocio (RLS). */
export const SUPABASE = {
  url: 'https://rwbgrlpelywslphswcfd.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ3YmdybHBlbHl3c2xwaHN3Y2ZkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3MTYyMzAsImV4cCI6MjExMTI5MjIzMH0.YFeuwK5lMDmiqPKoR5eyK4WP9VWKid_LrjE18P7S4Sk',
};
