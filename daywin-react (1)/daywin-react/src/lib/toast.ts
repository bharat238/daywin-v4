import { notify } from './store';

export const toastState = { msg: '', visible: false };
let timer: number | undefined;

export function toast(msg: string) {
  toastState.msg = msg;
  toastState.visible = true;
  clearTimeout(timer);
  timer = window.setTimeout(() => {
    toastState.visible = false;
    notify();
  }, 2000);
  notify();
}
