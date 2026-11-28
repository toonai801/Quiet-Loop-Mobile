const tau = 2 * Math.PI;
const pitches = [396,417,528,639,741,852,963];

class PatternVoice extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.recipe = options.processorOptions;
    this.elapsed = this.leftPhase = this.rightPhase = 0;
    this.state = "pause";
    this.speed = this.depth = 1;
    this.port.onmessage = ({data}) => {
      if (typeof data === "string") this.state = data;
      else { this.speed = data.speed; this.depth = data.depth;
        if (["pair","layer"].includes(this.recipe.mode)) {this.recipe.base=data.base;this.recipe.rate=data.rate;} }
    };
  }

  process(inputs, outputs) {
    if (this.state !== "play") return this.state !== "stop";
    const [left,right] = outputs[0];
    const {mode,base,rate} = this.recipe;
    for (let i=0; i<left.length; i++) {
      const t = this.elapsed;
      this.elapsed += this.speed/sampleRate;
      let hz = base;
      if (mode === "sequence") {
        const position = (t % 210) / 30;
        const index = Math.floor(position);
        const blend = Math.max(0,(position-index)*30-29);
        hz = pitches[index] + (pitches[(index+1)%7]-pitches[index])*blend;
      }
      const beat = mode === "drift" ? (rate+(this.recipe.end ?? 2))/2+(rate-(this.recipe.end ?? 2))/2*Math.cos(tau*t/120)
        : (mode === "pair" || mode === "layer") ? rate : 0;
      let l = Math.sin(this.leftPhase)*0.24;
      let r = Math.sin(this.rightPhase)*0.24;
      if (mode === "pulse") {
        const gain = 1-this.depth*0.45*(1+Math.cos(tau*t*rate));
        l *= gain;
        r *= gain;
      } else if (mode === "pan" || mode === "layer") {
        const motion = this.depth*Math.sin(tau*t*(mode === "pan" ? rate : 0.25));
        if (mode === "pan") {
          l *= 0.65-0.35*motion;
          r *= 0.65+0.35*motion;
        } else {
          const accent = this.depth*0.07*Math.sin(this.leftPhase*2)*(0.5-0.5*Math.cos(tau*t));
          l += accent*(1-motion)/2;
          r += accent*(1+motion)/2;
        }
      }
      left[i] = l;
      right[i] = r;
      this.leftPhase = (this.leftPhase+tau*hz/sampleRate)%tau;
      this.rightPhase = (this.rightPhase+tau*(hz+beat)/sampleRate)%tau;
    }
    return true;
  }
}
registerProcessor("quiet-pattern",PatternVoice);
