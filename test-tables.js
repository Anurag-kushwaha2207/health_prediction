const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(
  'https://uwxyjubryebbpdajqjpj.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV3eHlqdWJyeWViYnBkYWpxanBqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI4ODk4NDIsImV4cCI6MjA4ODQ2NTg0Mn0.2s-Lakh1QJsEeDB5s1TNYUS27wXpPfhFJLkjuXxZPgY'
);

async function testConnection() {
  console.log('Testing connection to Supabase...');
  
  // Test Medicines
  const { data: medData, error: medError } = await supabase.from('medicines').select('id').limit(1);
  console.log('Medicines Table:', medError ? 'ERROR: ' + medError.message : 'SUCCESS! Rows: ' + medData.length);
  
  // Test Doctors
  const { data: docData, error: docError } = await supabase.from('doctors').select('id').limit(1);
  console.log('Doctors Table:', docError ? 'ERROR: ' + docError.message : 'SUCCESS! Rows: ' + docData.length);
  
  // Test Family
  const { data: famData, error: famError } = await supabase.from('family').select('id').limit(1);
  console.log('Family Table:', famError ? 'ERROR: ' + famError.message : 'SUCCESS! Rows: ' + famData.length);
  
  // Test Profiles
  const { data: profData, error: profError } = await supabase.from('profiles').select('user_id').limit(1);
  console.log('Profiles Table:', profError ? 'ERROR: ' + profError.message : 'SUCCESS! Rows: ' + profData.length);
}

testConnection();
