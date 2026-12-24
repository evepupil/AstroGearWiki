import { roundTo } from "@astrogear/catalog";
import type { BackfocusRigSolution, OpticalTrainNode } from "@astrogear/astro-core";

export interface StaticOpticalChainDiagramProps {
  readonly solution: BackfocusRigSolution;
  readonly ariaLabel: string;
  readonly targetLabel: string;
  readonly achievedLabel: string;
  readonly sensorPlaneLabel: string;
  readonly petzvalExemptLabel: string;
  readonly filterShiftLabel: string;
}

function getNodeVisualTokens(role: OpticalTrainNode["role"]): {
  readonly fill: string;
  readonly stroke: string;
  readonly tag: string;
  readonly textColor: string;
} {
  switch (role) {
    case "ota":
      return {
        fill: "var(--secondary)",
        stroke: "var(--brand)",
        tag: "OTA",
        textColor: "var(--brand)",
      };
    case "reducer_flattener":
      return {
        fill: "var(--status-adapter-bg)",
        stroke: "var(--status-adapter-stroke)",
        tag: "REDUCER",
        textColor: "var(--status-adapter-fg)",
      };
    case "fixed_accessory":
      return {
        fill: "var(--card)",
        stroke: "var(--input-hover)",
        tag: "INLINE",
        textColor: "var(--foreground)",
      };
    case "solved_spacer":
      return {
        fill: "var(--status-safe-bg)",
        stroke: "var(--status-safe-stroke)",
        tag: "SPACER",
        textColor: "var(--status-safe-fg)",
      };
    case "camera":
      return {
        fill: "var(--secondary)",
        stroke: "var(--foreground)",
        tag: "CAMERA",
        textColor: "var(--foreground)",
      };
  }
}

function truncateLabel(text: string, maxLen: number): string {
  if (text.length <= maxLen) {
    return text;
  }
  return `${text.slice(0, maxLen - 1)}…`;
}

function formatGenderShort(gender: string): string {
  switch (gender) {
    case "male":
      return "M";
    case "female":
      return "F";
    case "bayonet_body":
      return "Body";
    case "bayonet_lens":
      return "Lens";
    case "clamp":
      return "Clamp";
    default:
      return "—";
  }
}

export function StaticOpticalChainDiagram({
  solution,
  ariaLabel,
  targetLabel,
  achievedLabel,
  sensorPlaneLabel,
  petzvalExemptLabel,
  filterShiftLabel,
}: StaticOpticalChainDiagramProps) {
  const nodes = solution.nodes;
  const blockWidth = 152;
  const blockHeight = 84;
  const gapWidth = 44;
  const paddingX = 24;
  const topY = 48;
  const totalWidth = Math.max(
    680,
    paddingX * 2 + nodes.length * blockWidth + Math.max(0, nodes.length - 1) * gapWidth + 24,
  );
  const totalHeight = 228;

  const firstSpacerStartIndex = nodes.findIndex((n) => n.role === "reducer_flattener") >= 0 ? 1 : 0;
  const measureStartX = paddingX + firstSpacerStartIndex * (blockWidth + gapWidth) + blockWidth;
  const cameraIndex = nodes.length - 1;
  const cameraX = paddingX + cameraIndex * (blockWidth + gapWidth);
  const sensorPlaneX = cameraX + blockWidth - 12;

  const summaryStatusStroke =
    solution.status === "thread_blocked" || solution.status === "insufficient_backfocus"
      ? "var(--status-danger-stroke)"
      : solution.status === "solved_within_tolerance" || solution.status === "no_solution_within_tolerance"
        ? "var(--status-caution-stroke)"
        : solution.status === "petzval_exempt"
          ? "var(--status-adapter-stroke)"
          : "var(--status-safe-stroke)";

  return (
    <div className="w-full overflow-x-auto rounded-lg border border-border bg-card p-3">
      <svg
        role="img"
        aria-label={ariaLabel}
        viewBox={`0 0 ${String(totalWidth)} ${String(totalHeight)}`}
        width={totalWidth}
        height={totalHeight}
        className="h-auto min-w-[660px] w-full"
      >
        {/* Subtle blueprint grid lines */}
        <line
          x1={paddingX}
          y1={topY + blockHeight / 2}
          x2={totalWidth - paddingX}
          y2={topY + blockHeight / 2}
          stroke="var(--border)"
          strokeWidth="1"
          strokeDasharray="4 4"
        />

        {/* Optical axis light cone indicator from OTA to sensor */}
        <polygon
          points={`${String(paddingX + blockWidth)},${String(topY + 20)} ${String(sensorPlaneX)},${String(topY + blockHeight / 2 - 4)} ${String(sensorPlaneX)},${String(topY + blockHeight / 2 + 4)} ${String(paddingX + blockWidth)},${String(topY + blockHeight - 20)}`}
          fill="var(--brand)"
          fillOpacity="0.06"
        />

        {/* Nodes & mechanical thread junctions */}
        {nodes.map((node, index) => {
          const x = paddingX + index * (blockWidth + gapWidth);
          const visual = getNodeVisualTokens(node.role);
          const conn = node.incomingConnection;

          const connStroke =
            conn === null
              ? "var(--status-adapter-stroke)"
              : conn.compatible
                ? "var(--status-safe-stroke)"
                : "var(--status-danger-stroke)";

          const connBg =
            conn === null
              ? "var(--status-adapter-bg)"
              : conn.compatible
                ? "var(--status-safe-bg)"
                : "var(--status-danger-bg)";

          const connFg =
            conn === null
              ? "var(--status-adapter-fg)"
              : conn.compatible
                ? "var(--status-safe-fg)"
                : "var(--status-danger-fg)";

          const threadText =
            conn !== null
              ? `${conn.upstreamPort.threadStandard}`
              : node.frontPort !== null
                ? node.frontPort.threadStandard
                : "";

          const genderPairText =
            conn !== null
              ? `${formatGenderShort(conn.upstreamPort.gender)}→${formatGenderShort(conn.downstreamPort.gender)}`
              : "";

          return (
            <g key={`${node.role}-${node.slug}-${String(index)}`}>
              {/* Incoming mechanical connection bridge */}
              {index > 0 && (
                <g>
                  <line
                    x1={x - gapWidth}
                    y1={topY + blockHeight / 2}
                    x2={x}
                    y2={topY + blockHeight / 2}
                    stroke={connStroke}
                    strokeWidth="2.5"
                    strokeDasharray={conn?.compatible === false ? "4 3" : undefined}
                  />
                  {/* Connector status circle */}
                  <circle
                    cx={x - gapWidth / 2}
                    cy={topY + blockHeight / 2}
                    r="10"
                    fill={connBg}
                    stroke={connStroke}
                    strokeWidth="1.5"
                  />
                  <text
                    x={x - gapWidth / 2}
                    y={topY + blockHeight / 2 + 4}
                    textAnchor="middle"
                    fill={connFg}
                    fontSize="11"
                    fontWeight="700"
                    fontFamily="var(--font-mono)"
                  >
                    {conn === null ? "•" : conn.compatible ? "✓" : "!"}
                  </text>
                  {threadText !== "" && (
                    <text
                      x={x - gapWidth / 2}
                      y={topY - 12}
                      textAnchor="middle"
                      fill="var(--muted-foreground)"
                      fontSize="9.5"
                      fontFamily="var(--font-mono)"
                    >
                      {truncateLabel(threadText, 12)}
                    </text>
                  )}
                  {genderPairText !== "" && (
                    <text
                      x={x - gapWidth / 2}
                      y={topY - 1}
                      textAnchor="middle"
                      fill={connFg}
                      fontSize="9"
                      fontWeight="600"
                      fontFamily="var(--font-mono)"
                    >
                      {genderPairText}
                    </text>
                  )}
                </g>
              )}

              {/* Precision block with crisp 2px metal port corners */}
              <rect
                x={x}
                y={topY}
                width={blockWidth}
                height={blockHeight}
                rx="3"
                fill={visual.fill}
                stroke={visual.stroke}
                strokeWidth="1.5"
              />

              {/* Role chip */}
              <text
                x={x + 10}
                y={topY + 17}
                fill={visual.textColor}
                fontSize="9.5"
                fontWeight="700"
                letterSpacing="0.06em"
                fontFamily="var(--font-mono)"
              >
                {visual.tag}
              </text>

              {/* Optical length readout */}
              <text
                x={x + blockWidth - 10}
                y={topY + 17}
                textAnchor="end"
                fill="var(--foreground)"
                fontSize="10.5"
                fontWeight="700"
                fontFamily="var(--font-mono)"
              >
                {node.role === "ota" ? "REF 0" : `${roundTo(node.opticalLengthMm, 2).toFixed(2)} mm`}
              </text>

              {/* Component Name */}
              <text
                x={x + 10}
                y={topY + 42}
                fill="var(--foreground)"
                fontSize="11.5"
                fontWeight="600"
                fontFamily="var(--font-sans)"
              >
                {truncateLabel(node.name, 20)}
              </text>

              {/* Rear or front port technical annotation */}
              <text
                x={x + 10}
                y={topY + 62}
                fill="var(--muted-foreground)"
                fontSize="9.5"
                fontFamily="var(--font-mono)"
              >
                {node.role === "ota" && node.rearPort
                  ? `Rear: ${truncateLabel(node.rearPort.threadStandard, 14)}`
                  : node.role === "camera" && node.frontPort
                    ? `Flange: ${roundTo(node.opticalLengthMm, 2).toFixed(1)}mm`
                    : node.frontPort && node.rearPort
                      ? `${truncateLabel(node.frontPort.threadStandard, 9)}→${truncateLabel(node.rearPort.threadStandard, 9)}`
                      : ""}
              </text>

              {/* Sensor vertical focal plane marker inside camera block */}
              {node.role === "camera" && (
                <g>
                  <line
                    x1={sensorPlaneX}
                    y1={topY + 6}
                    x2={sensorPlaneX}
                    y2={topY + blockHeight - 6}
                    stroke="var(--brand)"
                    strokeWidth="2"
                    strokeDasharray="3 2"
                  />
                  <text
                    x={sensorPlaneX}
                    y={topY - 8}
                    textAnchor="end"
                    fill="var(--brand)"
                    fontSize="9.5"
                    fontWeight="700"
                    fontFamily="var(--font-mono)"
                  >
                    {sensorPlaneLabel}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Bottom engineering dimension bar from reference shoulder to camera sensor */}
        <g>
          <line
            x1={measureStartX}
            y1={topY + blockHeight + 28}
            x2={sensorPlaneX}
            y2={topY + blockHeight + 28}
            stroke={summaryStatusStroke}
            strokeWidth="2"
          />
          <line
            x1={measureStartX}
            y1={topY + blockHeight + 20}
            x2={measureStartX}
            y2={topY + blockHeight + 36}
            stroke={summaryStatusStroke}
            strokeWidth="2"
          />
          <line
            x1={sensorPlaneX}
            y1={topY + blockHeight + 20}
            x2={sensorPlaneX}
            y2={topY + blockHeight + 36}
            stroke={summaryStatusStroke}
            strokeWidth="2"
          />

          <text
            x={(measureStartX + sensorPlaneX) / 2}
            y={topY + blockHeight + 52}
            textAnchor="middle"
            fill="var(--foreground)"
            fontSize="11.5"
            fontWeight="700"
            fontFamily="var(--font-mono)"
          >
            {solution.target.isStrict && solution.target.effectiveTargetMm !== null
              ? `${targetLabel}: ${roundTo(solution.target.effectiveTargetMm, 2).toFixed(2)} mm · ${achievedLabel}: ${roundTo(solution.achievedBackfocusMm, 2).toFixed(2)} mm`
              : `${petzvalExemptLabel} · ${achievedLabel}: ${roundTo(solution.achievedBackfocusMm, 2).toFixed(2)} mm`}
          </text>

          {solution.target.filterOffsetMm > 0 && (
            <text
              x={(measureStartX + sensorPlaneX) / 2}
              y={topY + blockHeight + 69}
              textAnchor="middle"
              fill="var(--muted-foreground)"
              fontSize="10"
              fontFamily="var(--font-mono)"
            >
              {`${filterShiftLabel}: +${roundTo(solution.target.filterOffsetMm, 2).toFixed(2)} mm (+t/3)`}
            </text>
          )}
        </g>
      </svg>
    </div>
  );
}
