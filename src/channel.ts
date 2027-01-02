/// <reference types="vite/client" />
import channel from '../taptap.channel.json';

export const IS_TAPTAP = import.meta.env.MODE === 'taptap';
export const TRIAL_VERSION = channel.versionName;
