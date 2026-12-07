declare module 'qrcode' {
  function toDataURL(text: string, opts?: Record<string, unknown>): Promise<string>;
  const qrcode: typeof toDataURL & { toDataURL: typeof toDataURL };
  export default qrcode;
  export { toDataURL };
}
