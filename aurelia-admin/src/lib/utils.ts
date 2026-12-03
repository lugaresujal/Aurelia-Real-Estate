export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
export const uid = () => Math.random().toString(36).slice(2, 10);
export const money = (n: number, cur: "INR" | "AED" = "INR") =>
  cur === "AED" ? `AED ${Number(n).toLocaleString("en-US")}` : `₹${Number(n).toLocaleString("en-IN")}`;
export const fileToDataUrl = (f: File) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(new Error("Could not read file"));
    r.readAsDataURL(f);
  });
