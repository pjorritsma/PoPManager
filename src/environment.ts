// Where does the app run, and what is allowed there?
import * as a1lib from 'alt1';
import { say } from './core/language.ts';

export const inAlt1 = (): boolean => !!window.alt1;
export const permissions = () => ({
  installed: inAlt1() && alt1.permissionInstalled,
  screen: inAlt1() && alt1.permissionPixel,
  overlay: inAlt1() && alt1.permissionOverlay,
});
export const appconfigUrl = (): string => new URL('./appconfig.json', document.location.href).href;
export const addLink = (): string => `alt1://addapp/${appconfigUrl()}`;
/** Alt1 only works on Windows. */
export const canHaveAlt1 = (): boolean => /Windows/.test(navigator.userAgent);

export function register(): void {
  if (inAlt1()) alt1.identifyAppUrl('./appconfig.json');
}

/** One image of the game, exactly as Alt1 sees it. Only looking: nothing goes to the game. */
export function grabPicture(): ImageData {
  if (!permissions().screen) throw new Error(say('Alt1 has not given the app permission to read the screen yet.', 'Alt1 geeft de app nog geen toestemming om het scherm te lezen.'));
  if (!alt1.rsLinked) throw new Error(say('Alt1 cannot see RuneScape yet. Start the game and click in it once.', 'Alt1 ziet RuneScape nog niet. Start het spel en klik er één keer in.'));
  const picture = a1lib.captureHoldFullRs().toData();
  for (let i = 3; i < picture.data.length; i += 4) picture.data[i] = 255;
  return picture;
}
/** The same image as a canvas, to save it as a file. */
export function captureScreen(): HTMLCanvasElement {
  const picture = grabPicture(), c = document.createElement('canvas');
  c.width = picture.width;
  c.height = picture.height;
  c.getContext('2d')!.putImageData(picture, 0, 0);
  return c;
}
/** Pixels of a screenshot, without colour correction. The file stays on this device. */
export async function openImage(b: Blob): Promise<ImageData> {
  const source = await createImageBitmap(b, { colorSpaceConversion: 'none' }), c = document.createElement('canvas');
  c.width = source.width;
  c.height = source.height;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(source, 0, 0);
  source.close();
  return g.getImageData(0, 0, c.width, c.height);
}
