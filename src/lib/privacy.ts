const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/giu;
// Ten or more digits, optionally spaced: phone numbers, not prices or dates.
const PHONE = /(?<![\p{L}\p{N}])\+?\d(?:[\s().-]?\d){9,13}(?![\p{L}\p{N}])/gu;

export const hasContactDetails = (text: string) => text.search(EMAIL) !== -1 || text.search(PHONE) !== -1;

export const maskContactDetails = (text: string) =>
  text.replace(EMAIL, "[email removed]").replace(PHONE, "[phone removed]");
