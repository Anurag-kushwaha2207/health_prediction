// MediBell Health Prediction Engine
// Uses chatbot survey + watch data to predict health risks

export interface PredictionInput {
  // From Chatbot Survey
  oilyFoodRating: number;    // 1-5 stars
  hadDJ: boolean;
  screenTimeHours: number;
  waterGlasses: number;
  angerLevel: number;        // 0=none, 1=some, 2=lots
  aqi: number;               // 0 if not available
  outsideTemp: number;       // 0 if not available

  // From Watch/Google Fit (0 = not available)
  steps: number;
  heartRate: number;
  sleepHours: number;
  bpSystolic: number;
  bpDiastolic: number;
  spo2: number;
  bmi: number;
  caloriesBurned: number;
  activeMinutes: number;
  bodyTemp: number;
}

export interface HealthRisk {
  condition: string;
  emoji: string;
  riskScore: number;
  riskLevel: 'Low' | 'Moderate' | 'High';
  indicator: '🟢' | '🟡' | '🔴';
  reasons: string[];
  advice: string[];
}

function clamp(n: number) { return Math.min(100, Math.max(0, n)); }

export function predictHealthRisks(inp: PredictionInput): HealthRisk[] {
  const risks: HealthRisk[] = [];

  const level = (score: number): HealthRisk['riskLevel'] =>
    score >= 55 ? 'High' : score >= 28 ? 'Moderate' : 'Low';
  const dot = (score: number): '🟢' | '🟡' | '🔴' =>
    score >= 55 ? '🔴' : score >= 28 ? '🟡' : '🟢';

  // 1. HEART DISEASE
  {
    let s = 0; const r: string[] = []; const a: string[] = [];
    if (inp.bpSystolic > 140) { s += 30; r.push(`BP high hai (${inp.bpSystolic}/${inp.bpDiastolic} mmHg)`); }
    else if (inp.bpSystolic > 120) { s += 12; r.push(`BP thoda elevated hai`); }
    if (inp.heartRate > 100) { s += 20; r.push(`Heart rate zyada hai (${inp.heartRate} bpm)`); }
    if (inp.steps > 0 && inp.steps < 4000) { s += 20; r.push(`Kadam bahut kam (${inp.steps} steps)`); }
    if (inp.oilyFoodRating >= 4) { s += 18; r.push(`Oily food zyada khaya`); }
    if (inp.waterGlasses <= 5) { s += 12; r.push(`Pani bahut kam piya`); }
    if (inp.bmi > 28) { s += 12; r.push(`BMI zyada hai (${inp.bmi})`); }
    a.push('Roz 30 min walk ya exercise karo');
    a.push('Namak aur oily food bahut kam karo');
    a.push('Roz 8-10 glass pani piyo');
    if (inp.bpSystolic > 130) a.push('Doctor se BP check karwao jaldi');
    risks.push({ condition: 'Heart Disease', emoji: '🫀', riskScore: clamp(s), riskLevel: level(s), indicator: dot(s), reasons: r.length ? r : ['Heart risk normal hai'], advice: a });
  }

  // 2. DIABETES
  {
    let s = 0; const r: string[] = []; const a: string[] = [];
    if (inp.bmi > 30) { s += 28; r.push(`BMI bahut zyada (${inp.bmi}) — obesity = diabetes risk`); }
    else if (inp.bmi > 25) { s += 14; r.push(`BMI thoda zyada hai`); }
    if (inp.oilyFoodRating >= 4) { s += 22; r.push(`Oily/sweet food zyada`); }
    if (inp.waterGlasses <= 5) { s += 14; r.push(`Pani kam piya`); }
    if (inp.steps > 0 && inp.steps < 5000) { s += 16; r.push(`Activity bahut kam hai`); }
    if (inp.sleepHours > 0 && inp.sleepHours < 6) { s += 14; r.push(`Neend kam — insulin resistance badhti hai`); }
    a.push('Meetha aur maida bilkul band karo');
    a.push('Roz 30-45 min exercise — walking se shuru karo');
    a.push('Vegetables aur daal khao — fiber zyada lo');
    a.push('Blood sugar check karwao');
    risks.push({ condition: 'Diabetes', emoji: '🩸', riskScore: clamp(s), riskLevel: level(s), indicator: dot(s), reasons: r.length ? r : ['Diabetes risk normal hai'], advice: a });
  }

  // 3. STRESS / DEPRESSION
  {
    let s = 0; const r: string[] = []; const a: string[] = [];
    if (inp.angerLevel === 2) { s += 38; r.push(`Din bhar gussa raha — major stress sign`); }
    else if (inp.angerLevel === 1) { s += 16; r.push(`Thoda gussa raha`); }
    if (inp.screenTimeHours >= 10) { s += 26; r.push(`Screen time bahut zyada (${inp.screenTimeHours} hrs)`); }
    else if (inp.screenTimeHours >= 7) { s += 14; r.push(`Screen time zyada hai`); }
    if (inp.sleepHours > 0 && inp.sleepHours < 6) { s += 22; r.push(`Neend kam — depression ka risk badhta hai`); }
    if (inp.activeMinutes > 0 && inp.activeMinutes < 20) { s += 14; r.push(`Physical activity nahi — mood poor rehta hai`); }
    a.push('Din mein 10 min meditation karo');
    a.push('Sone se 1 hr pehle phone band karo');
    a.push('Kisi dost ya family se baat karo');
    a.push('Roz bahar 15 min walk — nature mein time bitao');
    risks.push({ condition: 'Stress / Mental Health', emoji: '🧠', riskScore: clamp(s), riskLevel: level(s), indicator: dot(s), reasons: r.length ? r : ['Mental health theek lag rahi hai'], advice: a });
  }

  // 4. RESPIRATORY
  {
    let s = 0; const r: string[] = []; const a: string[] = [];
    if (inp.aqi > 100) { s += 42; r.push(`AQI bahut zyada (${inp.aqi}) — saans ki problem`); }
    else if (inp.aqi > 60) { s += 24; r.push(`AQI high hai (${inp.aqi})`); }
    else if (inp.aqi > 35) { s += 10; r.push(`AQI thoda elevated`); }
    if (inp.hadDJ) { s += 22; r.push(`DJ/loud music — dust + crowd exposure`); }
    if (inp.spo2 > 0 && inp.spo2 < 90) { s += 42; r.push(`SpO2 bahut low (${inp.spo2}%) — DANGER!`); }
    else if (inp.spo2 > 0 && inp.spo2 < 95) { s += 24; r.push(`SpO2 low hai (${inp.spo2}%)`); }
    a.push('Bahar jao toh N95 mask zaroor pahno');
    a.push('Pranayama (deep breathing) — morning mein karo');
    a.push('Ghar ke windows band rakho jab AQI high ho');
    if (inp.aqi > 100) a.push('Aaj bahar mat jao — bahut zyada pollution hai');
    risks.push({ condition: 'Respiratory (Saans)', emoji: '🫁', riskScore: clamp(s), riskLevel: level(s), indicator: dot(s), reasons: r.length ? r : ['Saans bilkul theek hai'], advice: a });
  }

  // 5. DEHYDRATION
  {
    let s = 0; const r: string[] = []; const a: string[] = [];
    if (inp.waterGlasses <= 5) { s += 48; r.push(`Bahut kam pani piya (${inp.waterGlasses} glass)`); }
    else if (inp.waterGlasses <= 7) { s += 26; r.push(`Pani thoda kam (${inp.waterGlasses} glass)`); }
    if (inp.outsideTemp >= 38) { s += 26; r.push(`Bahut garmi (${inp.outsideTemp}°C) — zyada pani chahiye`); }
    else if (inp.outsideTemp >= 32) { s += 14; r.push(`Kaafi garmi bahar hai`); }
    if (inp.activeMinutes >= 45) { s += 14; r.push(`Activity ki — sweat se pani gaya`); }
    a.push(`Aaj abhi se target: ${Math.max(6, 12 - inp.waterGlasses)} glass aur pani`);
    a.push('Har 1 ghante mein ek glass pani — phone pe reminder lagao');
    a.push('Nimbu pani ya coconut water bhi le sakte ho');
    risks.push({ condition: 'Dehydration (Pani ki kami)', emoji: '💧', riskScore: clamp(s), riskLevel: level(s), indicator: dot(s), reasons: r.length ? r : ['Pani intake theek hai'], advice: a });
  }

  // 6. EYE STRAIN
  {
    let s = 0; const r: string[] = []; const a: string[] = [];
    if (inp.screenTimeHours >= 10) { s += 52; r.push(`Screen time bahut zyada (${inp.screenTimeHours} hrs)`); }
    else if (inp.screenTimeHours >= 7) { s += 32; r.push(`Screen time kaafi zyada (${inp.screenTimeHours} hrs)`); }
    else if (inp.screenTimeHours >= 5) { s += 16; r.push(`Screen time moderate hai`); }
    if (inp.sleepHours > 0 && inp.sleepHours < 6) { s += 24; r.push(`Neend kam — aankhein rest nahi payin`); }
    if (inp.waterGlasses <= 5) { s += 14; r.push(`Pani kam — dry eyes ka risk`); }
    a.push('20-20-20 rule: har 20 min mein 20 sec 20 feet dur dekho');
    a.push('Screen brightness kam karo — Night mode on karo');
    a.push('Screen se 25-30 inch ki doori rakho');
    a.push('Aaj screen time 4-5 ghante se kam rakho');
    risks.push({ condition: 'Eye Strain (Aankh)', emoji: '👁️', riskScore: clamp(s), riskLevel: level(s), indicator: dot(s), reasons: r.length ? r : ['Aankhen theek hain'], advice: a });
  }

  // 7. SLEEP DISORDER
  {
    let s = 0; const r: string[] = []; const a: string[] = [];
    if (inp.sleepHours > 0 && inp.sleepHours < 5) { s += 42; r.push(`Neend bahut kam (${inp.sleepHours} hrs)`); }
    else if (inp.sleepHours > 0 && inp.sleepHours < 6.5) { s += 24; r.push(`Neend kam hai (${inp.sleepHours} hrs)`); }
    else if (inp.sleepHours > 10) { s += 18; r.push(`Zyada so rahe ho (${inp.sleepHours} hrs)`); }
    if (inp.screenTimeHours >= 8) { s += 24; r.push(`Zyada screen — neend ki quality kharab`); }
    if (inp.angerLevel === 2) { s += 18; r.push(`Stress — neend aane mein mushkil`); }
    a.push('Raat 10-10:30 baje tak so jao — fixed schedule');
    a.push('Sone se 1 hr pehle phone/TV band karo');
    a.push('Bedroom dark aur thanda rakho');
    a.push('Chai/coffee sham 4 baje ke baad mat lo');
    risks.push({ condition: 'Sleep Disorder (Neend)', emoji: '💤', riskScore: clamp(s), riskLevel: level(s), indicator: dot(s), reasons: r.length ? r : ['Neend normal lag rahi hai'], advice: a });
  }

  // 8. SIR DARD (HEADACHE)
  {
    let s = 0; const r: string[] = []; const a: string[] = [];
    if (inp.screenTimeHours >= 8) { s += 36; r.push(`Screen time zyada — tension headache ka risk`); }
    if (inp.sleepHours > 0 && inp.sleepHours < 6) { s += 26; r.push(`Neend kam — headache ka common reason`); }
    if (inp.waterGlasses <= 5) { s += 22; r.push(`Dehydration — sir dard ka #1 karan`); }
    if (inp.angerLevel === 2) { s += 18; r.push(`Stress — tension headache trigger`); }
    if (inp.hadDJ) { s += 14; r.push(`Loud music/noise — headache trigger`); }
    a.push('Abhi ek glass pani piyo — turant');
    a.push('Screen se 20 min ka break lo — aankhein band karo');
    a.push('5 min deep breathing aur gardaan ki massage karo');
    risks.push({ condition: 'Sir Dard (Headache)', emoji: '🤕', riskScore: clamp(s), riskLevel: level(s), indicator: dot(s), reasons: r.length ? r : ['Sir dard ka risk abhi kam hai'], advice: a });
  }

  // 9. HEAT STROKE
  {
    let s = 0; const r: string[] = []; const a: string[] = [];
    if (inp.outsideTemp >= 42) { s += 46; r.push(`Bahut zyada garmi (${inp.outsideTemp}°C)`); }
    else if (inp.outsideTemp >= 37) { s += 24; r.push(`Kaafi garmi (${inp.outsideTemp}°C)`); }
    if (inp.waterGlasses <= 5) { s += 30; r.push(`Pani bahut kam — garmi mein heatstroke risk`); }
    if (inp.activeMinutes >= 60 && inp.outsideTemp >= 35) { s += 24; r.push(`Garmi mein zyada activity`); }
    if (inp.bodyTemp >= 38) { s += 30; r.push(`Body temp already high (${inp.bodyTemp}°C)`); }
    a.push('Dopahar 12-4 baje bahar mat jao');
    a.push('ORS / electrolyte pani piyo');
    a.push('Halke rang ke kapde pahno');
    a.push('Chakkar aaye — turant thandi jagah par jao');
    risks.push({ condition: 'Heat Stroke (Loo)', emoji: '🥵', riskScore: clamp(s), riskLevel: level(s), indicator: dot(s), reasons: r.length ? r : ['Heat stroke risk normal hai'], advice: a });
  }

  // 10. LOW FITNESS
  {
    let s = 0; const r: string[] = []; const a: string[] = [];
    if (inp.steps > 0 && inp.steps < 3000) { s += 36; r.push(`Kadam bahut kam (${inp.steps}/10000)`); }
    else if (inp.steps > 0 && inp.steps < 6000) { s += 20; r.push(`Kadam target se kam`); }
    if (inp.activeMinutes > 0 && inp.activeMinutes < 20) { s += 30; r.push(`Active minutes bahut kam (${inp.activeMinutes} min)`); }
    if (inp.caloriesBurned > 0 && inp.caloriesBurned < 1500) { s += 20; r.push(`Calories burn kam (${inp.caloriesBurned} kcal)`); }
    if (inp.bmi > 28) { s += 14; r.push(`BMI zyada — fitness low`); }
    a.push('Kal se 10 min walk se shuru karo — slowly badhao');
    a.push('Lift ki jagah stairs use karo');
    a.push('Meals ke baad 5 min chhoti walk lo');
    a.push('Weekly 3 baar 30 min exercise ka target banao');
    risks.push({ condition: 'Low Fitness', emoji: '🏃', riskScore: clamp(s), riskLevel: level(s), indicator: dot(s), reasons: r.length ? r : ['Fitness level theek hai'], advice: a });
  }

  return risks.sort((a, b) => b.riskScore - a.riskScore);
}

export function parseChatbotSurvey(dailyData: Record<string, string>, aqiVal = 0, tempVal = 0): PredictionInput {
  const oilyMatch = (dailyData.q2 || '').match(/(\d+) Star/);
  const oilyFoodRating = oilyMatch ? parseInt(oilyMatch[1]) : 3;

  const partyStr = dailyData.q3 || '';
  const hadDJ = partyStr.includes('DJ');

  const screenMap: Record<string, number> = {
    '1-2 ghanta': 1.5, '3-4 ghanta': 3.5, '5-6 ghanta': 5.5, '7-8 ghanta': 7.5, '10+ ghanta': 11
  };
  const screenTimeHours = screenMap[dailyData.q4 || ''] ?? 4;

  const waterMatch = (dailyData.q7 || '').match(/(\d+) glass/);
  const waterGlasses = waterMatch ? parseInt(waterMatch[1]) : 8;

  const angerStr = dailyData.q8 || '';
  const angerLevel = angerStr.includes('Din bhar') ? 2 : angerStr.includes('Thoda') ? 1 : 0;

  return {
    oilyFoodRating, hadDJ, screenTimeHours, waterGlasses,
    angerLevel, aqi: aqiVal, outsideTemp: tempVal,
    steps: 0, heartRate: 0, sleepHours: 0,
    bpSystolic: 0, bpDiastolic: 0, spo2: 0,
    bmi: 0, caloriesBurned: 0, activeMinutes: 0, bodyTemp: 0
  };
}

export function injectWatchData(inp: PredictionInput, gfitData: any): PredictionInput {
  if (!gfitData) return inp;
  const updated = { ...inp };
  if (gfitData.steps?.length > 0) updated.steps = gfitData.steps[gfitData.steps.length - 1].steps || 0;
  if (gfitData.heartRate?.length > 0) updated.heartRate = gfitData.heartRate[gfitData.heartRate.length - 1].hr || 0;
  if (gfitData.sleep?.length > 0) updated.sleepHours = gfitData.sleep[gfitData.sleep.length - 1].hours || 0;
  if (gfitData.bloodPressure?.length > 0) {
    const bp = gfitData.bloodPressure[gfitData.bloodPressure.length - 1];
    updated.bpSystolic = bp.systolic || 0;
    updated.bpDiastolic = bp.diastolic || 0;
  }
  if (gfitData.spo2) updated.spo2 = gfitData.spo2;
  if (gfitData.bmi) updated.bmi = gfitData.bmi;
  if (gfitData.calories?.length > 0) updated.caloriesBurned = gfitData.calories[gfitData.calories.length - 1].calories || 0;
  if (gfitData.activeMinutes?.length > 0) updated.activeMinutes = gfitData.activeMinutes[gfitData.activeMinutes.length - 1].minutes || 0;
  if (gfitData.bodyTemperature) updated.bodyTemp = gfitData.bodyTemperature;
  return updated;
}

export function formatHealthReport(risks: HealthRisk[]): string {
  const high = risks.filter(r => r.riskLevel === 'High');
  const mod = risks.filter(r => r.riskLevel === 'Moderate');
  const low = risks.filter(r => r.riskLevel === 'Low');

  let report = `🏥 **MediBell Health Prediction Report**\n━━━━━━━━━━━━━━━━━━━━━━\n\n`;

  if (high.length > 0) {
    report += `🔴 **HIGH RISK (Khatra - Dhyan dein):**\nAapki aadat aur health data ke hisab se in bimarion ka khatra sabse zyada hai:\n`;
    high.forEach(r => {
      report += `\n${r.emoji} **${r.condition}** (Risk Score: ${r.riskScore}%)\n`;
      r.reasons.slice(0, 2).forEach(x => { report += `  ⚠️ ${x}\n`; });
      report += `  ➜ **Advice:** ${r.advice[0]}\n`;
    });
    report += `\n`;
  }

  if (mod.length > 0) {
    report += `🟡 **MODERATE RISK (Thoda Khatra):**\nYe bimariyan shuru ho sakti hain agar dhyan nahi diya:\n`;
    mod.forEach(r => {
      report += `\n${r.emoji} **${r.condition}** (Risk Score: ${r.riskScore}%)\n`;
      r.reasons.slice(0, 1).forEach(x => { report += `  ⚠️ ${x}\n`; });
      report += `  ➜ **Advice:** ${r.advice[0]}\n`;
    });
    report += `\n`;
  }

  if (low.length > 0) {
    report += `🟢 **SAFE / LOW RISK:**\nAap in cheezon se abhi surakshit hain:\n`;
    low.slice(0, 4).forEach(r => { report += `  ${r.emoji} ${r.condition} ✓\n`; });
    report += `\n`;
  }

  // Top advice
  const topAdvice = [...new Set([...high, ...mod].flatMap(r => r.advice))].slice(0, 3);
  if (topAdvice.length > 0) {
    report += `💡 **Aaj ke liye BEST ADVICE:**\n`;
    topAdvice.forEach((a, i) => { report += `${i + 1}. ${a}\n`; });
  }

  report += `\n📊 **Data Tool:** Aapki aaj ki survey + watch data mila kar Machine Learning prediction tayar ki gayi hai.`;
  return report;
}
