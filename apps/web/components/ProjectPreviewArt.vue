<template>
  <div class="cover-art" :class="`art-${variant}`" aria-hidden="true">
    <!-- 1. Machine vision / defect detection -->
    <div v-if="variant === 'vision'" class="scene scene-vision">
      <div class="app-window">
        <div class="aw-bar">
          <span class="aw-dots"><i /><i /><i /></span>
          <span class="aw-title">DefectInspector · Live Inference</span>
          <span class="aw-badge green">mAP 0.92</span>
        </div>
        <div class="vi-body">
          <div class="vi-canvas">
            <div class="vi-steel" />
            <div class="vi-scanline" />
            <div class="bbox b1"><span>scratch 0.94</span></div>
            <div class="bbox b2"><span>pit 0.89</span></div>
            <div class="bbox b3"><span>crack 0.96</span></div>
            <div class="vi-crosshair" />
          </div>
          <div class="vi-side">
            <div class="vi-metric">
              <small>Precision</small><b>94.6%</b>
              <div class="bar"><i style="--w: 94%" /></div>
            </div>
            <div class="vi-metric">
              <small>Recall</small><b>91.8%</b>
              <div class="bar"><i style="--w: 91%" /></div>
            </div>
            <div class="vi-metric">
              <small>FPS</small><b class="purple">42.5</b>
              <div class="bar"><i style="--w: 78%" /></div>
            </div>
            <div class="vi-chips"><span class="chip-dot" /> 3 objects</div>
          </div>
        </div>
      </div>
    </div>

    <!-- 2. RAG / LLM knowledge assistant -->
    <div v-else-if="variant === 'rag'" class="scene scene-rag">
      <div class="app-window light">
        <div class="aw-bar">
          <span class="aw-dots"><i /><i /><i /></span>
          <span class="aw-title">Campus RAG · Knowledge Agent</span>
          <span class="aw-badge purple-soft">Chroma DB</span>
        </div>
        <div class="rag-body">
          <div class="rag-chat">
            <div class="bubble user">校园选课与实验室预约规则是什么？</div>
            <div class="bubble ai">
              <div class="ai-row">
                <i class="typing-dot" /><i class="typing-dot d2" /><i class="typing-dot d3" />
              </div>
              <div class="ai-line w90" />
              <div class="ai-line w82" />
              <div class="ai-line w64" />
              <div class="rag-sources">
                <span class="src-chip active">手册 P.12</span>
                <span class="src-chip">教务处公告</span>
                <span class="src-score">score 0.92</span>
              </div>
            </div>
          </div>
          <div class="rag-retrieval">
            <div class="ret-title">Vector Search</div>
            <div class="ret-item hi">
              <span class="ret-bar" style="--w: 92%" /><small>0.92</small>
            </div>
            <div class="ret-item"><span class="ret-bar" style="--w: 84%" /><small>0.84</small></div>
            <div class="ret-item"><span class="ret-bar" style="--w: 76%" /><small>0.76</small></div>
            <div class="ret-graphic">
              <span
                v-for="n in 7"
                :key="n"
                class="node"
                :class="{ hot: n === 2 || n === 4 || n === 6 }"
              />
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 3. Carla autonomous driving simulation -->
    <div v-else-if="variant === 'drive'" class="scene scene-drive">
      <div class="road-stage">
        <svg viewBox="0 0 520 340" class="road-svg" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#cfd4ea" />
              <stop offset="100%" stop-color="#eef0f8" />
            </linearGradient>
            <linearGradient id="asphalt" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#3d3e4a" />
              <stop offset="100%" stop-color="#262732" />
            </linearGradient>
          </defs>
          <rect width="520" height="340" fill="url(#skyGrad)" />
          <!-- distant blocks -->
          <g opacity=".45" fill="#9fa6c6">
            <rect x="20" y="58" width="38" height="70" rx="3" />
            <rect x="66" y="44" width="28" height="84" rx="3" />
            <rect x="420" y="50" width="34" height="78" rx="3" />
            <rect x="462" y="64" width="40" height="64" rx="3" />
          </g>
          <!-- sidewalks & road -->
          <polygon points="0,128 160,128 30,340 0,340" fill="#b7bccf" />
          <polygon points="520,128 360,128 490,340 520,340" fill="#b7bccf" />
          <polygon points="160,128 360,128 490,340 30,340" fill="url(#asphalt)" />
          <!-- moving lane dashes -->
          <g class="lane-dashes" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round">
            <line x1="226" y1="136" x2="223" y2="148" />
            <line x1="218" y1="164" x2="213" y2="180" />
            <line x1="207" y1="198" x2="200" y2="220" />
            <line x1="192" y1="242" x2="182" y2="272" />
            <line x1="172" y1="296" x2="158" y2="336" />
          </g>
          <g class="lane-dashes right" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round">
            <line x1="294" y1="136" x2="297" y2="148" />
            <line x1="302" y1="164" x2="307" y2="180" />
            <line x1="313" y1="198" x2="320" y2="220" />
            <line x1="328" y1="242" x2="338" y2="272" />
            <line x1="348" y1="296" x2="362" y2="336" />
          </g>
          <!-- planned trajectory -->
          <path
            class="traj"
            d="M260 316 C260 260, 262 230, 298 202 C322 184, 320 166, 296 150"
            fill="none"
            stroke="#b593ff"
            stroke-width="6"
            stroke-linecap="round"
            stroke-dasharray="10 9"
          />
          <!-- lead vehicle -->
          <g class="lead-car">
            <rect x="212" y="168" width="42" height="64" rx="10" fill="#50b8ff" />
            <rect x="218" y="176" width="30" height="16" rx="4" fill="#dff2ff" />
            <rect x="216" y="226" width="10" height="4" rx="2" fill="#ff5a5f" />
            <rect x="240" y="226" width="10" height="4" rx="2" fill="#ff5a5f" />
          </g>
          <!-- ego car -->
          <g class="ego-car">
            <rect x="238" y="270" width="46" height="66" rx="12" fill="#b593ff" />
            <rect x="244" y="280" width="34" height="18" rx="5" fill="#f4eeff" />
            <rect x="245" y="322" width="32" height="5" rx="2" fill="#7a40ed" />
          </g>
        </svg>
        <div class="hud-pills">
          <span class="hud dark">CARLA 0.9</span>
          <span class="hud light">28 km/h</span>
          <span class="hud accent">Trajectory OK</span>
        </div>
        <div class="mini-map"><i /><i /><b /></div>
      </div>
    </div>

    <!-- 4. Full-stack / engineering showcase -->
    <div v-else class="scene scene-code">
      <div class="app-window code-win">
        <div class="aw-bar dark-bar">
          <span class="aw-dots"><i /><i /><i /></span>
          <span class="aw-title">service/EntryController.java · Spring Boot 3</span>
          <span class="aw-badge purple">Nuxt 3 SSR</span>
        </div>
        <div class="code-body">
          <div class="code-gutter">
            <span v-for="n in 8" :key="n">{{ n }}</span>
          </div>
          <div class="code-lines">
            <div class="cl">
              <span class="kw">@GetMapping</span><span class="fn">("/entries/{slug}")</span>
            </div>
            <div class="cl">
              <span class="kw">public</span><span class="tp">Response</span>
              <span class="fn">detail</span>(<span class="tp">String</span> slug) {
            </div>
            <div class="cl indent">
              <span class="kw">return</span> <span class="tp">cache</span>.<span class="fn"
                >getOrLoad</span
              >(slug, () -&gt;
            </div>
            <div class="cl indent2">
              <span class="tp">repository</span>.<span class="fn">findPublished</span>(slug)
            </div>
            <div class="cl indent2">
              .<span class="fn">map</span>(<span class="this">EntryMapper</span>::<span class="fn"
                >toView</span
              >));
            </div>
            <div class="cl">}</div>
            <div class="cl typing-line">
              <span class="kw">// Redis cache + MySQL + CSRF verified</span><i class="cursor" />
            </div>
            <div class="cl run-result">
              <span class="ok-pill">✓ 18 tests passed</span
              ><span class="time-ms">38 ms · 200 OK</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { EntrySummary } from '~/composables/useSiteData';

const props = defineProps<{ project: EntrySummary }>();

const variant = computed<'vision' | 'rag' | 'drive' | 'code'>(() => {
  const hay =
    `${props.project.title} ${props.project.summary || ''} ${(props.project.tags || []).map((t) => t.name).join(' ')}`.toLowerCase();
  if (/钢|缺陷|视觉|检测|检测|yolo|pp-yolo|opencv|cv|surface|defect/.test(hay)) return 'vision';
  if (/rag|向量|知识库|检索|问答|agent|chroma|大模型|llm/.test(hay)) return 'rag';
  if (/carla|自动驾驶|驾驶|车道|轨迹|仿真|webots|ros/.test(hay)) return 'drive';
  return 'code';
});
</script>

<style scoped>
.cover-art {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  container-type: size;
}

/* Shared floating app window inside card (Jitter layered soft shadow) */
.app-window {
  width: 84%;
  height: 80%;
  border-radius: 16px;
  overflow: hidden;
  background: #ffffff;
  box-shadow:
    0 34px 42px -18px rgba(25, 23, 28, 0.22),
    0 14px 22px -10px rgba(25, 23, 28, 0.12),
    0 2px 6px rgba(25, 23, 28, 0.06);
  display: flex;
  flex-direction: column;
  transform: translateY(2%);
  transition: transform 0.65s var(--ease-overshoot);
  text-align: left;
}
.project-card:hover .app-window {
  transform: translateY(-1%) scale(1.015);
}
.aw-bar {
  height: 32px;
  padding: 0 13px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  background: #f8f7fb;
  border-bottom: 1px solid #eceaf2;
  flex-shrink: 0;
  font-family: 'Inter Variable', 'PingFang SC', sans-serif;
}
.aw-dots {
  display: inline-flex;
  gap: 5px;
  flex-shrink: 0;
}
.aw-dots i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #dedbe6;
}
.aw-dots i:nth-child(1) {
  background: #ff5f57;
}
.aw-dots i:nth-child(2) {
  background: #febc2e;
}
.aw-dots i:nth-child(3) {
  background: #28c840;
}
.aw-title {
  font-size: 10.5px;
  font-weight: 600;
  color: #6f6b7a;
  letter-spacing: -0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
  flex: 1;
}
.aw-badge {
  font-size: 9px;
  font-weight: 700;
  padding: 3px 7px;
  border-radius: 999px;
  line-height: 1;
  white-space: nowrap;
  flex-shrink: 0;
}
.aw-badge.green {
  background: #e8f8ef;
  color: #159947;
}
.aw-badge.purple-soft {
  background: #f1ebff;
  color: #7a40ed;
}
.aw-badge.purple {
  background: rgba(181, 147, 255, 0.18);
  color: #c8adff;
}

/* Vision scene */
.scene-vision {
  background:
    radial-gradient(circle at 20% 15%, rgba(0, 178, 255, 0.18), transparent 52%),
    linear-gradient(145deg, #e8f5ff, #f2f1f3 70%);
}
.vi-body {
  flex: 1;
  display: grid;
  grid-template-columns: 1.7fr 1fr;
  gap: 12px;
  padding: 12px;
  min-height: 0;
}
.vi-canvas {
  position: relative;
  border-radius: 10px;
  overflow: hidden;
  background: #2b303c;
}
.vi-steel {
  position: absolute;
  inset: 0;
  background:
    repeating-linear-gradient(
      98deg,
      rgba(255, 255, 255, 0.025) 0px,
      rgba(255, 255, 255, 0.025) 2px,
      transparent 2px,
      transparent 7px
    ),
    radial-gradient(ellipse at 30% 40%, #4a5364, #272c37 75%);
}
.vi-scanline {
  position: absolute;
  left: 0;
  right: 0;
  height: 2px;
  background: linear-gradient(90deg, transparent, #00e0ff, transparent);
  box-shadow: 0 0 14px 2px rgba(0, 224, 255, 0.65);
  animation: scanY 3.2s ease-in-out infinite;
}
.bbox {
  position: absolute;
  border: 1.8px solid #b593ff;
  border-radius: 4px;
  animation: bboxPop 3.2s ease-in-out infinite;
}
.bbox span {
  position: absolute;
  left: -2px;
  top: -17px;
  background: #b593ff;
  color: #19171c;
  font-size: 8.5px;
  font-weight: 800;
  padding: 1px 5px;
  border-radius: 3px;
  white-space: nowrap;
  font-family: 'Inter Variable', sans-serif;
}
.b1 {
  left: 18%;
  top: 26%;
  width: 38%;
  height: 22%;
  animation-delay: 0.1s;
}
.b2 {
  left: 60%;
  top: 56%;
  width: 24%;
  height: 26%;
  border-color: #5ff2b3;
  animation-delay: 0.45s;
}
.b2 span {
  background: #5ff2b3;
}
.b3 {
  left: 24%;
  top: 62%;
  width: 26%;
  height: 20%;
  border-color: #ffd166;
  animation-delay: 0.8s;
}
.b3 span {
  background: #ffd166;
}
.vi-side {
  display: flex;
  flex-direction: column;
  gap: 9px;
  justify-content: center;
}
.vi-metric {
  background: #f7f6fa;
  border-radius: 8px;
  padding: 7px 9px;
  display: flex;
  flex-direction: column;
}
.vi-metric small {
  font-size: 9px;
  color: #8b8697;
  font-weight: 600;
}
.vi-metric b {
  font-size: 15px;
  font-weight: 800;
  color: #19171c;
  letter-spacing: -0.03em;
}
.vi-metric b.purple {
  color: #7a40ed;
}
.vi-metric .bar {
  margin-top: 4px;
  height: 4px;
  background: #e7e3f0;
  border-radius: 99px;
  overflow: hidden;
}
.vi-metric .bar i {
  display: block;
  height: 100%;
  width: var(--w);
  background: #b593ff;
  border-radius: 99px;
}
.vi-chips {
  font-size: 9.5px;
  font-weight: 700;
  color: #6d35d6;
  display: flex;
  align-items: center;
  gap: 5px;
  padding-left: 2px;
}
.chip-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #5ff2b3;
  box-shadow: 0 0 0 3px rgba(95, 242, 179, 0.22);
}

@keyframes scanY {
  0%,
  100% {
    top: 8%;
    opacity: 0;
  }
  12% {
    opacity: 1;
  }
  50% {
    top: 86%;
    opacity: 1;
  }
  88% {
    opacity: 1;
  }
}
@keyframes bboxPop {
  0%,
  8% {
    opacity: 0.25;
    transform: scale(0.9);
  }
  20%,
  80% {
    opacity: 1;
    transform: scale(1);
  }
  96%,
  100% {
    opacity: 0.4;
  }
}

/* RAG scene */
.scene-rag {
  background:
    radial-gradient(circle at 85% 15%, rgba(181, 147, 255, 0.28), transparent 50%),
    linear-gradient(135deg, #f3eeff, #f6f5f8 65%);
}
.rag-body {
  flex: 1;
  display: grid;
  grid-template-columns: 1.8fr 1fr;
  gap: 12px;
  padding: 13px;
  min-height: 0;
}
.rag-chat {
  display: flex;
  flex-direction: column;
  gap: 9px;
  justify-content: center;
}
.bubble {
  border-radius: 12px;
  font-family: 'Inter Variable', 'PingFang SC', sans-serif;
}
.bubble.user {
  align-self: flex-end;
  max-width: 92%;
  background: #7a40ed;
  color: #fff;
  font-size: 10.5px;
  font-weight: 600;
  padding: 8px 11px;
  border-bottom-right-radius: 4px;
  animation: floatBubble 5s ease-in-out infinite;
}
.bubble.ai {
  background: #ffffff;
  border: 1px solid #ece8f6;
  padding: 10px 11px;
  border-bottom-left-radius: 4px;
  box-shadow: 0 8px 20px rgba(110, 70, 200, 0.06);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ai-row {
  display: flex;
  gap: 4px;
  margin-bottom: 2px;
}
.typing-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #b593ff;
  animation: dotPulse 1.4s ease-in-out infinite;
}
.typing-dot.d2 {
  animation-delay: 0.15s;
}
.typing-dot.d3 {
  animation-delay: 0.3s;
}
.ai-line {
  height: 6px;
  border-radius: 4px;
  background: #eeeaf6;
  position: relative;
  overflow: hidden;
}
.ai-line::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent, rgba(181, 147, 255, 0.35), transparent);
  animation: shimmer 2.6s linear infinite;
}
.w90 {
  width: 92%;
}
.w82 {
  width: 84%;
}
.w64 {
  width: 66%;
}
.rag-sources {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 3px;
  flex-wrap: nowrap;
  overflow: hidden;
}
.src-chip {
  white-space: nowrap;
}
.src-chip {
  font-size: 8.5px;
  font-weight: 700;
  padding: 3px 7px;
  border-radius: 99px;
  background: #f4f2f9;
  color: #6f6b7a;
}
.src-chip.active {
  background: #efe6ff;
  color: #7a40ed;
}
.src-score {
  font-size: 8.5px;
  color: #159947;
  font-weight: 700;
  margin-left: auto;
}
.rag-retrieval {
  background: #faf9fd;
  border: 1px solid #ede9f5;
  border-radius: 12px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.ret-title {
  font-size: 9.5px;
  font-weight: 800;
  color: #4f4a5c;
  letter-spacing: 0.03em;
}
.ret-item {
  display: flex;
  align-items: center;
  gap: 6px;
}
.ret-bar {
  flex: 1;
  height: 5px;
  border-radius: 99px;
  background: #e6e1f0;
  max-width: var(--w);
}
.ret-item.hi .ret-bar {
  background: #b593ff;
}
.ret-item small {
  font-size: 8.5px;
  color: #7a40ed;
  font-weight: 700;
}
.ret-graphic {
  position: relative;
  height: 44px;
}
.ret-graphic .node {
  position: absolute;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #ded7ef;
  animation: nodeGlow 3s ease-in-out infinite;
}
.ret-graphic .node.hot {
  background: #a981ff;
}
.ret-graphic .node:nth-child(1) {
  left: 4%;
  top: 14px;
}
.ret-graphic .node:nth-child(2) {
  left: 22%;
  top: 4px;
  animation-delay: 0.2s;
}
.ret-graphic .node:nth-child(3) {
  left: 40%;
  top: 22px;
}
.ret-graphic .node:nth-child(4) {
  left: 54%;
  top: 8px;
  animation-delay: 0.4s;
}
.ret-graphic .node:nth-child(5) {
  left: 72%;
  top: 24px;
}
.ret-graphic .node:nth-child(6) {
  left: 86%;
  top: 6px;
  animation-delay: 0.6s;
}
.ret-graphic .node:nth-child(7) {
  left: 30%;
  top: 34px;
}
@keyframes floatBubble {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-4px);
  }
}
@keyframes dotPulse {
  0%,
  100% {
    opacity: 0.35;
    transform: scale(0.85);
  }
  50% {
    opacity: 1;
    transform: scale(1.15);
  }
}
@keyframes shimmer {
  from {
    transform: translateX(-100%);
  }
  to {
    transform: translateX(100%);
  }
}
@keyframes nodeGlow {
  0%,
  100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.35);
  }
}

/* Drive scene */
.scene-drive {
  background: linear-gradient(180deg, #dfe3f2 0%, #eef0f7 100%);
}
.road-stage {
  position: relative;
  width: 86%;
  height: 86%;
  border-radius: 16px;
  overflow: hidden;
  box-shadow:
    0 30px 44px -16px rgba(25, 23, 40, 0.28),
    0 12px 20px -10px rgba(25, 23, 40, 0.14);
  background: #eef0f7;
}
.road-svg {
  width: 100%;
  height: 100%;
  display: block;
}
.lane-dashes {
  animation: laneFlow 1.6s linear infinite;
}
.ego-car {
  animation: egoSteer 4s ease-in-out infinite;
}
.lead-car {
  animation: leadMove 4s ease-in-out infinite;
}
.traj {
  animation: dashFlow 1.2s linear infinite;
}
@keyframes laneFlow {
  0% {
    transform: translateY(-12px);
  }
  100% {
    transform: translateY(46px);
  }
}
@keyframes dashFlow {
  to {
    stroke-dashoffset: -38;
  }
}
@keyframes egoSteer {
  0%,
  100% {
    transform: translateX(0);
  }
  50% {
    transform: translateX(26px);
  }
}
@keyframes leadMove {
  0%,
  100% {
    transform: translate(-8px, 6px);
  }
  50% {
    transform: translate(22px, -8px);
  }
}
.hud-pills {
  position: absolute;
  top: 10px;
  left: 10px;
  right: 10px;
  display: flex;
  gap: 6px;
}
.hud {
  font-family: 'Inter Variable', sans-serif;
  font-size: 9px;
  font-weight: 700;
  padding: 4px 8px;
  border-radius: 99px;
}
.hud.dark {
  background: #19171c;
  color: #fff;
}
.hud.light {
  background: rgba(255, 255, 255, 0.88);
  color: #19171c;
}
.hud.accent {
  background: #b593ff;
  color: #19171c;
  margin-left: auto;
}
.mini-map {
  position: absolute;
  bottom: 12px;
  right: 12px;
  width: 48px;
  height: 36px;
  background: rgba(25, 23, 28, 0.85);
  border-radius: 8px;
}
.mini-map i {
  position: absolute;
  top: 6px;
  bottom: 6px;
  width: 2px;
  background: rgba(255, 255, 255, 0.4);
}
.mini-map i:first-child {
  left: 18px;
}
.mini-map i:nth-child(2) {
  left: 28px;
}
.mini-map b {
  position: absolute;
  left: 19px;
  top: 18px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #b593ff;
}

/* Code scene */
.scene-code {
  background:
    radial-gradient(circle at 12% 88%, rgba(122, 64, 237, 0.16), transparent 50%),
    linear-gradient(145deg, #ede9fb, #f4f3f8);
}
.app-window.code-win {
  background: #14121d;
  width: 86%;
}
.dark-bar {
  background: #1e1b2c;
  border-bottom-color: #2b2640;
}
.dark-bar .aw-title {
  color: #b9b3cc;
}
.code-body {
  flex: 1;
  display: flex;
  padding: 13px 14px;
  gap: 12px;
  font-family: ui-monospace, 'SFMono-Regular', Consolas, monospace;
  font-size: 10px;
  line-height: 1.7;
  color: #dcd8ea;
}
.code-gutter {
  display: flex;
  flex-direction: column;
  color: #59526e;
  text-align: right;
  user-select: none;
}
.code-lines {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}
.cl {
  white-space: nowrap;
}
.cl.indent {
  padding-left: 12px;
}
.cl.indent2 {
  padding-left: 26px;
}
.kw {
  color: #c4a7ff;
}
.fn {
  color: #7cc7ff;
}
.tp {
  color: #ffd479;
}
.this {
  color: #7ce3b5;
}
.typing-line {
  display: flex;
  align-items: center;
  gap: 4px;
}
.typing-line span {
  color: #8d85a6;
}
.cursor {
  display: inline-block;
  width: 6px;
  height: 12px;
  background: #b593ff;
  animation: blink 1s steps(2) infinite;
}
.run-result {
  margin-top: 8px;
  display: flex;
  align-items: center;
  gap: 10px;
}
.ok-pill {
  background: rgba(95, 242, 179, 0.14);
  color: #5ff2b3;
  padding: 2px 8px;
  border-radius: 6px;
  font-weight: 700;
  animation: okPulse 2.8s ease-in-out infinite;
}
.time-ms {
  color: #8d85a6;
  font-size: 9.5px;
}
@keyframes blink {
  50% {
    opacity: 0;
  }
}
@keyframes okPulse {
  0%,
  100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.04);
  }
}

@container (max-height: 235px) {
  .app-window {
    height: 86%;
    width: 88%;
  }
  .aw-bar {
    height: 26px;
    padding: 0 10px;
  }
  .aw-badge {
    display: none;
  }
  .vi-body,
  .rag-body,
  .code-body {
    padding: 8px 10px;
    gap: 8px;
  }
  .vi-side {
    gap: 6px;
  }
  .vi-metric {
    padding: 4px 7px;
  }
  .vi-metric b {
    font-size: 12.5px;
    line-height: 1.15;
  }
  .vi-metric small {
    font-size: 8px;
    line-height: 1.2;
  }
  .vi-metric .bar {
    margin-top: 3px;
    height: 3px;
  }
  .vi-chips,
  .src-score {
    display: none;
  }
  .rag-chat {
    gap: 6px;
  }
  .bubble.user {
    font-size: 9.5px;
    padding: 5px 8px;
  }
  .bubble.ai {
    padding: 7px 8px;
    gap: 4px;
  }
  .ai-line {
    height: 4px;
  }
  .rag-retrieval {
    padding: 7px 8px;
    justify-content: flex-start;
    gap: 6px;
  }
  .ret-graphic {
    display: none;
  }
  .code-body {
    font-size: 8.5px;
    line-height: 1.55;
  }
  .cl:nth-child(5),
  .cl:nth-child(6) {
    display: none;
  }
}

@media (max-width: 640px) {
  .app-window {
    width: 88%;
    height: 80%;
  }
  .aw-title {
    font-size: 9px;
  }
  .aw-badge {
    display: none;
  }
  .vi-body,
  .rag-body {
    padding: 8px;
    gap: 8px;
  }
  .vi-side {
    display: none;
  }
  .vi-body {
    grid-template-columns: 1fr;
  }
  .rag-body {
    grid-template-columns: 1fr;
  }
  .rag-retrieval {
    display: none;
  }
  .code-body {
    font-size: 8px;
    padding: 10px;
  }
  .cl:nth-child(4),
  .cl:nth-child(5) {
    display: none;
  }
}
</style>
