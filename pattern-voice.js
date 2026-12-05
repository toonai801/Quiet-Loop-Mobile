const tau = 2 * Math.PI;
const pitches = [396,417,528,639,741,852,963];

class PatternVoice extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.recipe = options.processorOptions;
    this.elapsed = this.leftPhase = this.rightPhase = 0;
    this.state = "pause";
    this.speed = this.depth = 1;
    this.env = 0;
    this.depthSm = this.depth;
    this.baseSm = this.recipe.base;
    this.rateSm = this.recipe.rate;
    this.port.onmessage = ({data}) => {
      if (typeof data === "string") this.state = data;
      else { this.speed = data.speed; this.depth = data.depth;
        if (["pair","layer"].includes(this.recipe.mode)) {this.recipe.base=data.base;this.recipe.rate=data.rate;} }
    };
  }

  process(inputs, outputs) {
    if (this.state === "stop") return false;
    const [left,right] = outputs[0];
    const {mode} = this.recipe;
    const envStep = 1/(0.12*sampleRate);
    const envTarget = this.state === "play" ? 1 : 0;
    for (let i=0; i<left.length; i++) {
      if (envTarget === 0 && this.env <= 0) { left[i] = 0; right[i] = 0; continue; }
      this.depthSm += (this.depth-this.depthSm)*0.002;
      this.baseSm += (this.recipe.base-this.baseSm)*0.002;
      this.rateSm += (this.recipe.rate-this.rateSm)*0.002;
      if (this.env < envTarget) this.env = Math.min(envTarget, this.env+envStep);
      else if (this.env > envTarget) this.env = Math.max(envTarget, this.env-envStep);
      const t = this.elapsed;
      this.elapsed += this.speed/sampleRate;
      let hz = this.baseSm;
      if (mode === "sequence") {
        const position = (t % 210) / 30;
        const index = Math.floor(position);
        const blend = Math.max(0,(position-index)*30-29);
        hz = pitches[index] + (pitches[(index+1)%7]-pitches[index])*blend;
      }
      const beat = mode === "drift" ? (this.rateSm+(this.recipe.end ?? 2))/2+(this.rateSm-(this.recipe.end ?? 2))/2*Math.cos(tau*t/120)
        : (mode === "pair" || mode === "layer") ? this.rateSm : 0;
      let l = Math.sin(this.leftPhase)*0.24;
      let r = Math.sin(this.rightPhase)*0.24;
      if (mode === "pulse") {
        const gain = 1-this.depthSm*0.45*(1+Math.cos(tau*t*this.rateSm));
        l *= gain;
        r *= gain;
      } else if (mode === "pan" || mode === "layer") {
        const motion = this.depthSm*Math.sin(tau*t*(mode === "pan" ? this.rateSm : 0.25));
        if (mode === "pan") {
          l *= 0.65-0.35*motion;
          r *= 0.65+0.35*motion;
        } else {
          const accent = this.depthSm*0.07*Math.sin(this.leftPhase*2)*(0.5-0.5*Math.cos(tau*t));
          l += accent*(1-motion)/2;
          r += accent*(1+motion)/2;
        }
      }
      left[i] = l*this.env;
      right[i] = r*this.env;
      this.leftPhase = (this.leftPhase+tau*hz/sampleRate)%tau;
      this.rightPhase = (this.rightPhase+tau*(hz+beat)/sampleRate)%tau;
    }
    return true;
  }
}
registerProcessor("quiet-pattern",PatternVoice);
