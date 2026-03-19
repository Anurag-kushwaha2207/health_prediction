// Google Fit API utility for fetching real health data

export const GOOGLE_FIT_CLIENT_ID = "576389765699-o0jolq533abg6sf62m8kqt2shqvf0trb.apps.googleusercontent.com";

// Scopes needed from Google Fit
export const GOOGLE_FIT_SCOPES = [
    "https://www.googleapis.com/auth/fitness.activity.read",
    "https://www.googleapis.com/auth/fitness.heart_rate.read",
    "https://www.googleapis.com/auth/fitness.body.read",
    "https://www.googleapis.com/auth/fitness.sleep.read",
    "https://www.googleapis.com/auth/fitness.blood_pressure.read",
    "https://www.googleapis.com/auth/fitness.body_temperature.read",
    "https://www.googleapis.com/auth/fitness.oxygen_saturation.read",
].join(" ");

const FITNESS_API_BASE = "https://www.googleapis.com/fitness/v1/users/me";

function getTimeRange(days: number) {
    const endTime = Date.now();
    const startTime = endTime - days * 24 * 60 * 60 * 1000;
    return { startTimeMillis: startTime.toString(), endTimeMillis: endTime.toString() };
}

function formatDate(millis: number): string {
    return new Date(millis).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatTime(millis: number): string {
    return new Date(millis).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
}

async function fitAggregate(accessToken: string, body: any) {
    const response = await fetch(`${FITNESS_API_BASE}/dataset:aggregate`, {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
    return response.json();
}

// Fetch steps
export async function fetchSteps(accessToken: string, days = 7) {
    const range = getTimeRange(days);
    const data = await fitAggregate(accessToken, {
        aggregateBy: [{ dataTypeName: "com.google.step_count.delta", dataSourceId: "derived:com.google.step_count.delta:com.google.android.gms:estimated_steps" }],
        bucketByTime: { durationMillis: 86400000 },
        ...range,
    });
    const steps: { date: string; steps: number }[] = [];
    if (data.bucket) {
        data.bucket.forEach((b: any) => {
            const date = formatDate(parseInt(b.startTimeMillis));
            const stepCount = b.dataset?.[0]?.point?.[0]?.value?.[0]?.intVal || 0;
            steps.push({ date, steps: stepCount });
        });
    }
    return steps;
}

// Fetch heart rate
export async function fetchHeartRate(accessToken: string, days = 1) {
    const range = getTimeRange(days);
    const data = await fitAggregate(accessToken, {
        aggregateBy: [{ dataTypeName: "com.google.heart_rate.bpm" }],
        bucketByTime: { durationMillis: 3600000 },
        ...range,
    });
    const heartRates: { time: string; hr: number }[] = [];
    if (data.bucket) {
        data.bucket.forEach((b: any) => {
            const time = formatTime(parseInt(b.startTimeMillis));
            if (b.dataset?.[0]?.point?.[0]?.value?.[0]?.fpVal) {
                heartRates.push({ time, hr: Math.round(b.dataset[0].point[0].value[0].fpVal) });
            }
        });
    }
    return heartRates;
}

// Fetch weight
export async function fetchWeight(accessToken: string, days = 30) {
    const range = getTimeRange(days);
    const data = await fitAggregate(accessToken, {
        aggregateBy: [{ dataTypeName: "com.google.weight" }],
        bucketByTime: { durationMillis: 86400000 },
        ...range,
    });
    let latestWeight: number | null = null;
    if (data.bucket) {
        for (const b of data.bucket) {
            if (b.dataset?.[0]?.point?.[0]?.value?.[0]?.fpVal) {
                latestWeight = Math.round(b.dataset[0].point[0].value[0].fpVal * 10) / 10;
            }
        }
    }
    return latestWeight;
}

// Fetch blood pressure
export async function fetchBloodPressure(accessToken: string, days = 7) {
    const range = getTimeRange(days);
    const data = await fitAggregate(accessToken, {
        aggregateBy: [{ dataTypeName: "com.google.blood_pressure" }],
        bucketByTime: { durationMillis: 86400000 },
        ...range,
    });
    const bpData: { date: string; systolic: number; diastolic: number }[] = [];
    if (data.bucket) {
        data.bucket.forEach((b: any) => {
            const date = formatDate(parseInt(b.startTimeMillis));
            if (b.dataset?.[0]?.point?.[0]?.value) {
                const v = b.dataset[0].point[0].value;
                const sys = Math.round(v[0]?.fpVal || 0);
                const dia = Math.round(v[1]?.fpVal || 0);
                if (sys > 0 && dia > 0) bpData.push({ date, systolic: sys, diastolic: dia });
            }
        });
    }
    return bpData;
}

// Fetch sleep
export async function fetchSleep(accessToken: string, days = 7) {
    const range = getTimeRange(days);
    const data = await fitAggregate(accessToken, {
        aggregateBy: [{ dataTypeName: "com.google.sleep.segment" }],
        bucketByTime: { durationMillis: 86400000 },
        ...range,
    });
    const sleepData: { date: string; hours: number; quality: string }[] = [];
    if (data.bucket) {
        data.bucket.forEach((b: any) => {
            const date = formatDate(parseInt(b.startTimeMillis));
            let totalMs = 0;
            if (b.dataset?.[0]?.point) {
                b.dataset[0].point.forEach((p: any) => {
                    totalMs += parseInt(p.endTimeNanos) / 1e6 - parseInt(p.startTimeNanos) / 1e6;
                });
            }
            const hours = Math.round((totalMs / 3600000) * 10) / 10;
            if (hours > 0) {
                const quality = hours >= 8 ? "Excellent" : hours >= 7 ? "Good" : hours >= 6 ? "Fair" : "Poor";
                sleepData.push({ date, hours, quality });
            }
        });
    }
    return sleepData;
}

// Fetch body temperature
export async function fetchBodyTemperature(accessToken: string, days = 7) {
    const range = getTimeRange(days);
    const data = await fitAggregate(accessToken, {
        aggregateBy: [{ dataTypeName: "com.google.body.temperature" }],
        bucketByTime: { durationMillis: 86400000 },
        ...range,
    });
    let latestTemp: number | null = null;
    if (data.bucket) {
        for (const b of data.bucket) {
            if (b.dataset?.[0]?.point?.[0]?.value?.[0]?.fpVal) {
                latestTemp = Math.round(b.dataset[0].point[0].value[0].fpVal * 10) / 10;
            }
        }
    }
    return latestTemp;
}

// Fetch calories burned
export async function fetchCalories(accessToken: string, days = 7) {
    const range = getTimeRange(days);
    const data = await fitAggregate(accessToken, {
        aggregateBy: [{ dataTypeName: "com.google.calories.expended", dataSourceId: "derived:com.google.calories.expended:com.google.android.gms:merge_calories_expended" }],
        bucketByTime: { durationMillis: 86400000 },
        ...range,
    });
    const calories: { date: string; calories: number }[] = [];
    if (data.bucket) {
        data.bucket.forEach((b: any) => {
            const date = formatDate(parseInt(b.startTimeMillis));
            const cal = b.dataset?.[0]?.point?.[0]?.value?.[0]?.fpVal ? Math.round(b.dataset[0].point[0].value[0].fpVal) : 0;
            calories.push({ date, calories: cal });
        });
    }
    return calories;
}

// Fetch distance walked/run
export async function fetchDistance(accessToken: string, days = 7) {
    const range = getTimeRange(days);
    const data = await fitAggregate(accessToken, {
        aggregateBy: [{ dataTypeName: "com.google.distance.delta", dataSourceId: "derived:com.google.distance.delta:com.google.android.gms:merge_distance_delta" }],
        bucketByTime: { durationMillis: 86400000 },
        ...range,
    });
    const distance: { date: string; km: number }[] = [];
    if (data.bucket) {
        data.bucket.forEach((b: any) => {
            const date = formatDate(parseInt(b.startTimeMillis));
            const dist = b.dataset?.[0]?.point?.[0]?.value?.[0]?.fpVal ? Math.round((b.dataset[0].point[0].value[0].fpVal / 1000) * 10) / 10 : 0;
            distance.push({ date, km: dist });
        });
    }
    return distance;
}

// Fetch active minutes
export async function fetchActiveMinutes(accessToken: string, days = 7) {
    const range = getTimeRange(days);
    const data = await fitAggregate(accessToken, {
        aggregateBy: [{ dataTypeName: "com.google.active_minutes" }],
        bucketByTime: { durationMillis: 86400000 },
        ...range,
    });
    const activeMinutes: { date: string; minutes: number }[] = [];
    if (data.bucket) {
        data.bucket.forEach((b: any) => {
            const date = formatDate(parseInt(b.startTimeMillis));
            const mins = b.dataset?.[0]?.point?.[0]?.value?.[0]?.intVal || 0;
            activeMinutes.push({ date, minutes: mins });
        });
    }
    return activeMinutes;
}

// Fetch oxygen saturation (SpO2)
export async function fetchOxygenSaturation(accessToken: string, days = 7) {
    const range = getTimeRange(days);
    const data = await fitAggregate(accessToken, {
        aggregateBy: [{ dataTypeName: "com.google.oxygen_saturation" }],
        bucketByTime: { durationMillis: 86400000 },
        ...range,
    });
    let latestSpO2: number | null = null;
    if (data.bucket) {
        for (const b of data.bucket) {
            if (b.dataset?.[0]?.point?.[0]?.value?.[0]?.fpVal) {
                latestSpO2 = Math.round(b.dataset[0].point[0].value[0].fpVal);
            }
        }
    }
    return latestSpO2;
}

// Fetch height (for BMI)
export async function fetchHeight(accessToken: string) {
    const range = getTimeRange(365);
    const data = await fitAggregate(accessToken, {
        aggregateBy: [{ dataTypeName: "com.google.height" }],
        bucketByTime: { durationMillis: 86400000 * 365 },
        ...range,
    });
    let latestHeight: number | null = null;
    if (data.bucket) {
        for (const b of data.bucket) {
            if (b.dataset?.[0]?.point?.[0]?.value?.[0]?.fpVal) {
                latestHeight = Math.round(b.dataset[0].point[0].value[0].fpVal * 100) / 100;
            }
        }
    }
    return latestHeight;
}

// Master function: Fetch ALL health data at once
export async function fetchAllGoogleFitData(accessToken: string) {
    try {
        const [stepsData, heartRateData, weight, bloodPressure, sleepData, bodyTemp, caloriesData, distanceData, activeMinutesData, spo2Data, heightData] =
            await Promise.allSettled([
                fetchSteps(accessToken),
                fetchHeartRate(accessToken),
                fetchWeight(accessToken),
                fetchBloodPressure(accessToken),
                fetchSleep(accessToken),
                fetchBodyTemperature(accessToken),
                fetchCalories(accessToken),
                fetchDistance(accessToken),
                fetchActiveMinutes(accessToken),
                fetchOxygenSaturation(accessToken),
                fetchHeight(accessToken),
            ]);

        const weightVal = weight.status === "fulfilled" ? weight.value : null;
        const heightVal = heightData.status === "fulfilled" ? heightData.value : null;
        let bmi: number | null = null;
        if (weightVal && heightVal && heightVal > 0) {
            bmi = Math.round((weightVal / (heightVal * heightVal)) * 10) / 10;
        }

        return {
            steps: stepsData.status === "fulfilled" ? stepsData.value : [],
            heartRate: heartRateData.status === "fulfilled" ? heartRateData.value : [],
            weight: weightVal,
            bloodPressure: bloodPressure.status === "fulfilled" ? bloodPressure.value : [],
            sleep: sleepData.status === "fulfilled" ? sleepData.value : [],
            bodyTemperature: bodyTemp.status === "fulfilled" ? bodyTemp.value : null,
            calories: caloriesData.status === "fulfilled" ? caloriesData.value : [],
            distance: distanceData.status === "fulfilled" ? distanceData.value : [],
            activeMinutes: activeMinutesData.status === "fulfilled" ? activeMinutesData.value : [],
            spo2: spo2Data.status === "fulfilled" ? spo2Data.value : null,
            height: heightVal,
            bmi,
        };
    } catch (error) {
        console.error("Error fetching Google Fit data:", error);
        return {
            steps: [], heartRate: [], weight: null, bloodPressure: [], sleep: [],
            bodyTemperature: null, calories: [], distance: [], activeMinutes: [],
            spo2: null, height: null, bmi: null,
        };
    }
}
