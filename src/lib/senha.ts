import 'server-only';
import { randomInt } from 'crypto';

const PALAVRAS = ['Casa', 'Mar', 'Sol', 'Rio', 'Luz', 'Flor', 'Ceu', 'Ouro', 'Trem', 'Mesa', 'Leao', 'Lua', 'Vento', 'Pedra', 'Ponte', 'Folha'];

/** Senha provisória fácil de ditar por mensagem: Palavra-0000-Palavra */
export function senhaProvisoria(): string {
  const p = () => PALAVRAS[randomInt(PALAVRAS.length)];
  return `${p()}-${randomInt(1000, 10000)}-${p()}`;
}
