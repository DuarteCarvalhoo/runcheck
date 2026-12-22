// WhatsApp invite. Opens WhatsApp with the text filled in. The person picks who gets it and presses send.
export function inviteText({ day, hour, c }, place, km, lang = "en") {
  const pt = lang.startsWith("pt"), n = Math.round;
  const date = new Date(day + "T12:00Z").toLocaleDateString(pt ? "pt-PT" : "en-US", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return pt
    ? `Vamos correr? ${date}, às ${hour}:00, em ${place}${km ? `, cerca de ${n(km)} km` : ""}. Previsão: sensação de ${n(c.low)}° a ${n(c.high)}°, ${c.rain}% de chuva e rajadas até ${n(c.gust)} km/h.`
    : `Want to go for a run? ${date} at ${hour}:00 in ${place}${km ? `, about ${n(km)} km` : ""}. Forecast: feels like ${n(c.low)}° to ${n(c.high)}°, ${c.rain}% chance of rain, gusts up to ${n(c.gust)} km/h.`;
}
export const inviteLink = text => "https://wa.me/?text=" + encodeURIComponent(text);
