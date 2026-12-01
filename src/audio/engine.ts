import { AudioEngine } from "./AudioEngine";
import { liveMeter, livePitch, useStudio } from "../store/useStudio";

export const engine = new AudioEngine({
  onPitch: (data) => {
    livePitch.current = data;
    useStudio.getState().setPitch(data);
  },
  onMeter: (data) => {
    liveMeter.current = data;
    useStudio.getState().setMeter(data);
  },
});
