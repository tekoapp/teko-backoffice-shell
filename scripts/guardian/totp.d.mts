export function totp(secret: string, atMs?: number): string;
export function nextTotp(secret: string, used: Record<string, number>): Promise<string>;
