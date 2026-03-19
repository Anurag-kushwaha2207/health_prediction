const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(
  'https://uwxyjubryebbpdajqjpj.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV3eHlqdWJyeWViYnBkYWpxanBqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI4ODk4NDIsImV4cCI6MjA4ODQ2NTg0Mn0.2s-Lakh1QJsEeDB5s1TNYUS27wXpPfhFJLkjuXxZPgY'
);

async function test() {
  const { data, error } = await supabase.from('kv').select('*').limit(1);
  console.log("kv table:", data, error);
  
  const { data: d2, error: e2 } = await supabase.from('medicines').select('*').limit(1);
  console.log("medicines table:", d2, e2);
}

test();
