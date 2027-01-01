import regularUrl from "../assets/fonts/Archivo-Regular.ttf?url";
import boldUrl from "../assets/fonts/Archivo-Bold.ttf?url";

async function asBase64(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("the quote's font didn't load");
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** The quote's typefaces, which the PDF embeds so it looks the same anywhere. */
export async function loadQuoteFonts() {
  const [regular, bold] = await Promise.all([asBase64(regularUrl), asBase64(boldUrl)]);
  return { regular, bold };
}
