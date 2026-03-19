import { useState, useRef, useEffect } from "react";
import { MessageCircle, X, Send, Camera, Mic, Loader2, Star } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Card } from "./ui/card";
import { toast } from "sonner";
import { t } from "../utils/chatbot-lang";
import { parseChatbotSurvey, injectWatchData, predictHealthRisks, formatHealthReport } from "../utils/health-predictor";

interface Message {
  text: string;
  isBot: boolean;
  image?: string;
  uiOptions?: any;
  botEmotion?: string;
}

export function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const [flowStep, setFlowStep] = useState(0);
  const [dailyData, setDailyData] = useState<any>({});
  const [aqiValue, setAqiValue] = useState(0);
  const [tempValue, setTempValue] = useState(0);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);
  useEffect(() => {
    if (isOpen) {
       // Always restart flow when opened as requested
       setMessages([]);
       setFlowStep(1);
       startDailyFlow();
 
       setTimeout(() => inputRef.current?.focus(), 100);
     }
  }, [isOpen]);



  const pushBotMessage = (textKey: string, uiOptions?: any, botEmotion?: string) => {
    setMessages(prev => [...prev, { text: t(textKey), isBot: true, uiOptions, botEmotion }]);
  }

  const startDailyFlow = () => {
    setFlowStep(1);
    setIsTyping(true);
    setTimeout(() => {
      setIsTyping(false);
      pushBotMessage("Aapka swagat hai! Chaliye aapka aaj ka daily health survey karte hain. 🩺\n\n1. Kya aapne aaj vitals aur symptoms check kiye hain?", {
        type: "buttons",
        options: ["Haan, check kiye ✅", "Nahi kiye ❌", "Abhi check/fill karke aata hu ⏳"]
      });
    }, 1000);
  }

  const handleFlowAnswer = async (answerKey: string, skipRender = false) => {
    const translatedAnswer = t(answerKey);
    if (!skipRender) {
      setMessages(prev => [...prev, { text: translatedAnswer, isBot: false }]);
    }
    setIsTyping(true);
    setDailyData((prev: any) => ({ ...prev, [`q${flowStep}`]: answerKey }));

    setTimeout(async () => {
      setIsTyping(false);

      if (flowStep === 1) {
        if (!answerKey.includes("Haan, check kiye")) {
          if (answerKey.includes("Nahi kiye")) {
            pushBotMessage("Bura na maanein, par pehle app mein vitals fill karein please! 🥲 Chaliye intezaar karta hoon, jab fill kar lein toh batayein.", {
              type: "buttons",
              options: ["Haan, check kiye ✅", "Abhi check/fill karke aata hu ⏳"]
            });
          } else {
            pushBotMessage("Theek hai, main aapka intezaar kar raha hoon. ⏳ Fill karne ke baad 'Haan' pe click karein.", {
              type: "buttons",
              options: ["Haan, check kiye ✅", "Nahi kiye ❌"]
            });
          }
          return;
        }
        setFlowStep(2);
        pushBotMessage("2. Aaj aapne oily food kitna khaya hai? (Star rating se batayein)", { type: "stars" });

      } else if (flowStep === 2) {
        if (!answerKey.includes("Star")) {
          pushBotMessage("2. Aaj aapne oily food kitna khaya hai? (Star rating se batayein)", { type: "stars" });
          return;
        }
        setFlowStep(3);
        pushBotMessage("3. Kya aapne aaj koi party attend ki? Aur kya wahan DJ baj raha tha? 🎧", {
          type: "buttons",
          options: ["No Party 🛑", "Haan, party thi (No DJ) 🎉", "Haan, party + DJ dono! 🔊"]
        });

      } else if (flowStep === 3) {
        if (!["No Party 🛑", "Haan, party thi (No DJ) 🎉", "Haan, party + DJ dono! 🔊"].includes(answerKey)) {
          pushBotMessage("3. Kya aapne aaj koi party attend ki? Aur kya wahan DJ baj raha tha? 🎧", {
            type: "buttons",
            options: ["No Party 🛑", "Haan, party thi (No DJ) 🎉", "Haan, party + DJ dono! 🔊"]
          });
          return;
        }
        setFlowStep(4);
        pushBotMessage("4. Aaj aapne TV, Mobile ya Laptop kitni der chalaya teeno ka mila ke? 📱💻📺", {
          type: "buttons",
          options: ["1-2 ghanta", "3-4 ghanta", "5-6 ghanta", "7-8 ghanta", "10+ ghanta"]
        });

      } else if (flowStep === 4) {
        if (!["1-2 ghanta", "3-4 ghanta", "5-6 ghanta", "7-8 ghanta", "10+ ghanta"].includes(answerKey)) {
          pushBotMessage("4. Aaj aapne TV, Mobile ya Laptop kitni der chalaya teeno ka mila ke? 📱💻📺", {
            type: "buttons",
            options: ["1-2 ghanta", "3-4 ghanta", "5-6 ghanta", "7-8 ghanta", "10+ ghanta"]
          });
          return;
        }
        setFlowStep(5);
        pushBotMessage("5. Aaj aapne kitna travel kiya? 🚗🚐", {
          type: "buttons",
          options: ["0 hr", "1 hr", "2 hr", "3 hr", "Other"]
        });

      } else if (flowStep === 5) {
        if (!["0 hr", "1 hr", "2 hr", "3 hr", "Other"].includes(answerKey) && !answerKey.includes("hr")) {
          pushBotMessage("5. Aaj aapne kitna travel kiya? 🚗🚐", {
            type: "buttons",
            options: ["0 hr", "1 hr", "2 hr", "3 hr", "Other"]
          });
          return;
        }

        if (answerKey === "Other") {
          pushBotMessage("Kripya niche type karke batayein ki kitni der travel kiya (jaise: 5 hr):");
          setFlowStep(5.5);
        } else {
          setFlowStep(6);
          askLocationAQI();
        }

      } else if (flowStep === 5.5) {
        setFlowStep(6);
        askLocationAQI();

      } else if (flowStep === 6) {
        if (answerKey === "Turn On Location 📍") {
          handleLocationAQI();
        } else if (answerKey === "AQI-DONE" || answerKey === "Nahi karna ❌") {
          setFlowStep(7);
          pushBotMessage("7. Aaj aapne pichle 24 ghante mein kitna pani piya? 🚰", {
            type: "buttons",
            options: ["5 glass", "7 glass", "9 glass", "11 glass", "15 glass"]
          });
        } else {
          askLocationAQI();
        }

      } else if (flowStep === 7) {
        if (!["5 glass", "7 glass", "9 glass", "11 glass", "15 glass"].includes(answerKey)) {
          pushBotMessage("7. Aaj aapne pichle 24 ghante mein kitna pani piya? 🚰", {
            type: "buttons",
            options: ["5 glass", "7 glass", "9 glass", "11 glass", "15 glass"]
          });
          return;
        }
        setFlowStep(8);
        pushBotMessage("8. Sach sach batana... Aaj aapko gussa kitna aaya? 😡", {
          type: "buttons",
          options: ["Bilkul nahi aaya 🙂", "Thoda bahut 😃", "Din bhar gussa aaya 😂😂😂😂"]
        });

      } else if (flowStep === 8) {
        if (!["Bilkul nahi aaya 🙂", "Thoda bahut 😃", "Din bhar gussa aaya 😂😂😂😂"].includes(answerKey)) {
          pushBotMessage("8. Sach sach batana... Aaj aapko gussa kitna aaya? 😡", {
            type: "buttons",
            options: ["Bilkul nahi aaya 🙂", "Thoda bahut 😃", "Din bhar gussa aaya 😂😂😂😂"]
          });
          return;
        }
        setFlowStep(9);

        if (answerKey.includes("Din bhar gussa aaya 😂😂😂😂")) {
          const profileStr = localStorage.getItem("medibell-profile-data") || "";
          let isMale = true;
          if (profileStr.toLowerCase().includes("female") || profileStr.toLowerCase().includes("neha") || profileStr.toLowerCase().includes("priya") || profileStr.toLowerCase().includes("sarah")) isMale = false;
          if (isMale) {
            pushBotMessage("Tere ko itna gussa kyun aa raha bhai? Bata... wife ne pita hai kya aaj tere ko? 🤣🤣🤣🤣", undefined, "🤣🤣🤣🤣");
          } else {
            pushBotMessage("Arey itna gussa kyun behen? Boyfriend ne new dress nahi dilayi kya aaj? 🤣🤣🤣🤣", undefined, "🤣🤣🤣🤣");
          }
        } else if (answerKey.includes("Thoda bahut 😃")) {
          pushBotMessage("Koi na, thoda gussa sabko aata hai. Control karein aur deep breathing lein. 😃", undefined, "😃");
        } else {
          pushBotMessage("Wah! Aapka mood toh mast hai. Khush rahiye! 🙂", undefined, "🙂");
        }

        // Run Health Prediction after 2 seconds
        setTimeout(() => {
          pushBotMessage("⏳ Aapka survey complete ho gaya! Ab main aapka Health Prediction Report bana raha hoon...");
        }, 1500);

        setTimeout(() => {
          try {
            // Parse survey answers
            const currentDailyData = {
              ...dailyData,
              [`q${flowStep}`]: answerKey
            };
            let inp = parseChatbotSurvey(currentDailyData, aqiValue, tempValue);

            // Try to inject watch data from localStorage (if Google Fit was connected)
            const gfitRaw = localStorage.getItem("gfit-last-data");
            if (gfitRaw) {
              try { inp = injectWatchData(inp, JSON.parse(gfitRaw)); } catch {}
            }

            const risks = predictHealthRisks(inp);
            const report = formatHealthReport(risks);
            pushBotMessage(report);

            setTimeout(() => {
              pushBotMessage("Aage koi sawaal ho toh poochho — medicines, vitals, ya koi bhi health advice! 😊");
            }, 1000);
          } catch (err) {
            pushBotMessage("Survey complete! Aage kuch poochhna ho toh batao.");
          }
        }, 3500);
      }
    }, 800);
  };

  const askLocationAQI = () => {
    pushBotMessage("6. Aapki Location chahiye taaki main aapke paas ka AQI (Air Quality Index) aur uski warning bata saku.", {
      type: "buttons",
      options: ["Turn On Location 📍", "Nahi karna ❌"]
    });
  }

  const handleLocationAQI = () => {
    if (!navigator.geolocation) {
      handleFlowAnswer("Browser nahi support karta location", true);
      return;
    }
    toast.info(t("Location check ho rahi hai..."), { id: "loc" });
    setIsTyping(true);
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;

        // Fetch AQI, Temperature, and City in parallel
        const [aqiRes, weatherRes, cityRes] = await Promise.all([
          fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=european_aqi`),
          fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`),
          fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=10&addressdetails=1`)
        ]);

        const aqiData = await aqiRes.json();
        const weatherData = await weatherRes.json();
        let cityData: any = {};
        try { cityData = await cityRes.json(); } catch(e) {}

        const aqi = aqiData.current?.european_aqi ?? 0;
        const temp = weatherData.current_weather?.temperature ?? null;
        const windspeed = weatherData.current_weather?.windspeed ?? null;
        const cityName = cityData?.address?.city || cityData?.address?.town || cityData?.address?.state || "Aapke Area";

        // Store for health prediction
        setAqiValue(aqi);
        if (temp !== null) setTempValue(temp);

        setIsTyping(false);
        toast.dismiss("loc");

        // AQI status
        const aqiEmoji = aqi <= 20 ? "🟢" : aqi <= 40 ? "🟡" : aqi <= 60 ? "🟠" : "🔴";
        const aqiMsg = aqi <= 20
          ? "Hawa bilkul saaf hai! Bahar jaao, fresh air lo. 🌿"
          : aqi <= 40
          ? "Hawa theek hai, thoda dhyan rakho. 😊"
          : aqi <= 60
          ? "Thoda pollution hai — bahar mask pehn sakte hain. 😷"
          : "Bahut zyada pollution! Ghar pe rehna behtar hai. 🏠";

        // Temperature status
        let tempEmoji = "🌡️";
        let tempMsg = "";
        if (temp !== null) {
          if (temp >= 42) { tempEmoji = "🥵"; tempMsg = "Bahut zyada garmi! Paani pite raho, dhoop se bache."; }
          else if (temp >= 35) { tempEmoji = "☀️"; tempMsg = "Kafi garmi hai, hydrated raho aur light kapde pahno."; }
          else if (temp >= 25) { tempEmoji = "😊"; tempMsg = "Maasam suhana hai! Perfect weather."; }
          else if (temp >= 15) { tempEmoji = "🍃"; tempMsg = "Thandi hawa chal rahi hai, jacket le lena."; }
          else if (temp >= 5) { tempEmoji = "🧥"; tempMsg = "Thanda hai! Garm kapde pehno."; }
          else { tempEmoji = "🥶"; tempMsg = "Bahut zyada thanda! Bahar kum jaao, warm raho."; }
        }

        const fullMsg =
          `📍 **${cityName}** ki Location mil gayi! Aas-paas ka maasam:\n\n` +
          `${aqiEmoji} **AQI (Air Quality Index): ${aqi}**\n${aqiMsg}\n\n` +
          (temp !== null
            ? `${tempEmoji} **Baahri Temperature: ${temp}°C** ${windspeed ? `| 💨 Wind: ${windspeed} km/h` : ""}\n${tempMsg}`
            : `🌡️ Temperature fetch nahi hua, baad mein try karein.`);

        pushBotMessage(fullMsg);
        setTimeout(() => {
          handleFlowAnswer("AQI-DONE", true);
        }, 1200);
      } catch (err) {
        setIsTyping(false);
        pushBotMessage("Location toh mil gayi, par weather data abhi fetch nahi hua. Baad me try karein.");
        setTimeout(() => { handleFlowAnswer("AQI-DONE", true); }, 1000);
      }
    }, () => {
      setIsTyping(false);
      pushBotMessage("Location permission denied. Koi baat nahi.");
      setTimeout(() => { handleFlowAnswer("AQI-DONE", true); }, 1000);
    });
  };

  const startListening = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      toast.error("Aapka browser voice input support nahi karta.");
      return;
    }
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.lang = 'hi-IN'; // Force Hindi input
    recognition.continuous = false;

    recognition.onstart = () => {
      setIsListening(true);
      toast.info("Sun raha hoon... Boliye!", { duration: 2000 });
    };

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInputMessage(prev => prev ? prev + " " + transcript : transcript);
    };

    recognition.onerror = () => {
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.start();
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 4 * 1024 * 1024) {
      toast.error("Image is too large.Please select an image under 4MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        setSelectedImage(event.target.result.toString());
        toast.success(t("Image attached"));
      }
    };
    reader.readAsDataURL(file);
  };

  const generateLocalResponse = (text: string, hasImage: boolean) => {
    const input = text.toLowerCase();

    const profileDataStr = localStorage.getItem("medibell-profile-data");

    let replyKey = "Main app ka data analyze kar raha hoon... aapki baat ko theek se samajh nahi paya. App 'mera data' ya 'vitals' ke baare mein puchhe!";

    if (input.includes("hello") || input.includes("hi") || input.includes("namaste")) {
      replyKey = "Namaste! Mai Montu AI hoon. Aaj kaafi healthy lag rahe hain!";
    }
    else if (input.includes("naam") || input.includes("name") || input.includes("mera") || input.includes("profile")) {
      if (profileDataStr) {
        const profile = JSON.parse(profileDataStr);
        return t("Namaste! Mai Montu AI hoon. Aaj kaafi healthy lag rahe hain!").replace("Namaste", `Namaste ${profile.name || ''}`);
      } else {
        replyKey = "Kshama karein, aapki profile details yahan nahi dikh rahin. Sayad save nahi ki hain.";
      }
    }
    else if (input.includes("dawai") || input.includes("medicine") || input.includes("pill") || input.includes("time") || input.includes("next")) {
      replyKey = "Aapki medicine schedule background mein loaded hai. Dashboard pe sab upcoming medicines hain, agar notifications on hain to alarm time pe alert karega!";
    }
    else if (input.includes("doctor") || input.includes("appointment")) {
      replyKey = "Aap 'Doctors' tab mein best doctor contact kar sakte hain aur 'My Doctors' mein unhe add kar sakte hain.";
    }
    else if (hasImage) {
      replyKey = "Aapne ek image bheji hai. Scan karke pata chalega, par offline hone ki wajah se direct lab report read nahi kar sakta. Kripya dhyan se use karein.";
    }

    return t(replyKey);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() && !selectedImage) return;

    const currentMessage = inputMessage;
    const currentImg = selectedImage;

    // Handle flow custom answers
    if (flowStep > 0 && flowStep < 9) {
      handleFlowAnswer(currentMessage);
      setInputMessage("");
      setSelectedImage(null);
      return;
    }

    setMessages(prev => [...prev, {
      text: currentMessage,
      isBot: false,
      image: currentImg || undefined
    }]);

    setInputMessage("");
    setSelectedImage(null);
    setIsTyping(true);

    setTimeout(() => {
      const botReply = generateLocalResponse(currentMessage, !!currentImg);
      setMessages(prev => [...prev, { text: botReply, isBot: true }]);
      setIsTyping(false);
    }, 1000);
  };

  return (
    <>
      {!isOpen && (
        <div
          id="chatbot-launcher"
          style={{ position: "fixed", bottom: "24px", right: "24px", zIndex: 999999 }}
        >
          <button
            onClick={() => setIsOpen(true)}
            style={{
              width: 64, height: 64, borderRadius: "50%",
              background: "linear-gradient(135deg, #f97316, #f59e0b)",
              border: "4px solid white",
              boxShadow: "0 8px 32px rgba(249,115,22,0.4)",
              display: "flex", alignItems: "center", justifyContent: "center",
              cursor: "pointer", position: "relative",
              transition: "transform 0.3s",
            }}
            onMouseEnter={e => (e.currentTarget.style.transform = "scale(1.1)")}
            onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}
          >
            <MessageCircle style={{ width: 32, height: 32, color: "white" }} />
            <span style={{
              position: "absolute", top: 2, right: 4,
              width: 14, height: 14, background: "#22c55e",
              borderRadius: "50%", border: "2px solid white",
              animation: "pulse 2s infinite"
            }} />
          </button>
        </div>
      )}

      {isOpen && (
        <div
          id="chatbot-panel"
          style={{ position: "fixed", bottom: "24px", right: "24px", zIndex: 999998, width: 380, maxWidth: "calc(100vw - 32px)", height: 550, maxHeight: "calc(100vh - 48px)" }}
        >
          <Card className="w-full h-full shadow-2xl bg-white flex flex-col rounded-2xl overflow-hidden border-2 border-orange-200">
            <div className="bg-gradient-to-r from-orange-500 to-amber-500 p-4 flex flex-col shrink-0 shadow-md relative">
              <div className="flex items-center justify-between w-full">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-lg border-2 border-amber-200">
                    <span className="text-xl">🤖</span>
                  </div>
                  <div className="flex flex-col">
                    <h3 className="font-bold text-white text-sm leading-tight">Montu AI</h3>
                    <div className="flex items-center gap-1">
                      <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                      <p className="text-[11px] text-orange-50 font-medium">Online</p>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="icon" onClick={() => setIsOpen(false)} className="text-white hover:bg-white/20 h-7 w-7">
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-3 bg-slate-50">
              {messages.map((message, index) => (
                <div key={index} className={`flex flex-col ${message.isBot ? 'items-start' : 'items-end'}`}>
                  {message.botEmotion && (
                    <div className="text-3xl mb-1 ml-2 animate-bounce">{message.botEmotion}</div>
                  )}
                  <div className={`max-w-[85%] p-3 rounded-2xl break-words shadow-sm ${message.isBot ? 'bg-white text-slate-800 border border-slate-200 rounded-tl-sm' : 'bg-gradient-to-br from-orange-500 to-amber-500 text-white font-medium rounded-tr-sm'}`}>
                    {message.image && (
                      <img src={message.image} alt="Upload" className="w-full max-w-[200px] rounded-lg mb-2 object-contain bg-black/10" />
                    )}
                    <div className="text-[14px] leading-relaxed break-words whitespace-pre-wrap">
                      {message.text.split('\n').map((line, i, arr) => {
                        const parts = line.split(/(\*\*.*?\*\*)/g);
                        return (
                          <span key={i}>
                            {parts.map((part, j) =>
                              part.startsWith('**') && part.endsWith('**') ? (
                                <strong key={j} className={message.isBot ? "font-bold text-slate-900" : "font-bold"}>{part.slice(2, -2)}</strong>
                              ) : (
                                part
                              )
                            )}
                            {i !== arr.length - 1 && <br />}
                          </span>
                        );
                      })}
                    </div>

                    {message.uiOptions?.type === "buttons" && (
                      <div className="mt-3 flex flex-col gap-2">
                        {message.uiOptions.options.map((opt: string) => (
                          <Button key={opt} variant="outline" size="sm" onClick={() => handleFlowAnswer(opt)} className="w-full whitespace-normal text-left h-auto py-2 px-3 border-orange-200 text-orange-700 bg-orange-50 hover:bg-orange-100 font-bold text-[13px]">
                            {t(opt)}
                          </Button>
                        ))}
                      </div>
                    )}
                    {message.uiOptions?.type === "stars" && (
                      <div className="mt-3 flex gap-1 justify-center bg-orange-50 p-2 rounded-lg border border-orange-100">
                        {[1, 2, 3, 4, 5].map(star => (
                          <button
                            key={star}
                            onClick={() => handleFlowAnswer(`${star} Star(s) Oily Food`)}
                            className="hover:scale-110 active:scale-95 transition-transform"
                          >
                            <Star className="w-7 h-7 text-yellow-500 fill-yellow-500 drop-shadow-sm" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {isTyping && (
                <div className="flex justify-start">
                  <div className="bg-white p-3 rounded-2xl rounded-tl-sm border border-slate-200 shadow-sm flex items-center gap-2">
                    <Loader2 className="w-4 h-4 text-orange-500 animate-spin" />
                    <span className="text-xs text-slate-500 font-medium">Montu...</span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} className="h-1" />
            </div>

            {selectedImage && (
              <div className="bg-white p-2 border-t border-slate-200 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 bg-slate-100 rounded-lg overflow-hidden border">
                    <img src={selectedImage} alt="Preview" className="w-full h-full object-cover" />
                  </div>
                  <span className="text-[11px] font-semibold text-slate-600">Image attached</span>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setSelectedImage(null)} className="text-red-500 hover:bg-red-50 h-8 w-8 p-0"><X className="w-4 h-4" /></Button>
              </div>
            )}

            <form onSubmit={handleSend} className="p-3 bg-white border-t border-slate-200 shrink-0">
              <div className="flex items-center gap-2 bg-slate-100 p-1.5 rounded-full outline outline-1 outline-orange-200">
                <input type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={handleImageUpload} />
                <Button type="button" variant="ghost" size="icon" className="w-8 h-8 rounded-full text-slate-600 hover:text-orange-600 hover:bg-white shrink-0" onClick={() => fileInputRef.current?.click()}>
                  <Camera className="w-5 h-5" />
                </Button>
                <Button type="button" variant="ghost" size="icon" className={`w-8 h-8 rounded-full shrink-0 ${isListening ? 'bg-red-100 text-red-600 animate-pulse' : 'text-slate-600 hover:text-orange-600 hover:bg-white'}`} onClick={startListening}>
                  <Mic className="w-5 h-5" />
                </Button>
                <Input ref={inputRef} value={inputMessage} onChange={(e) => setInputMessage(e.target.value)} placeholder={t("Type karke survey bharein ya dawai poochhein...")} className="flex-1 bg-transparent border-none shadow-none focus-visible:ring-0 px-1 text-[14px] font-semibold text-slate-900 placeholder:text-slate-500 placeholder:font-normal h-8" autoComplete="off" />
                <Button type="submit" disabled={isTyping || (!inputMessage.trim() && !selectedImage)} className="w-9 h-9 rounded-full bg-orange-500 hover:bg-orange-600 text-white shrink-0 shadow-md disabled:bg-slate-300 p-0">
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </>
  );
}
