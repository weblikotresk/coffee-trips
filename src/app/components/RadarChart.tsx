import { useState } from "react";

interface RadarChartProps {
  categories?: string[];
  levels?: number;
}

export function RadarChart({
  categories = [
    "Цветы",
    "Цитрусы",
    "Ягоды",
    "Фрукты",
    "Ферментация / Алкоголь",
    "Пряности",
    "Орехи / Шоколад",
    "Сладость"
  ],
  levels = 5
}: RadarChartProps) {
  const [filledSegments, setFilledSegments] = useState<Set<string>>(new Set());

  const centerX = 350;
  const centerY = 350;
  const maxRadius = 160;
  const minRadius = 16;

  const angleStep = (2 * Math.PI) / categories.length;

  const toggleSegment = (categoryIndex: number, level: number) => {
    const key = `${categoryIndex}-${level}`;
    setFilledSegments(prev => {
      const newSet = new Set(prev);
      if (newSet.has(key)) {
        newSet.delete(key);
      } else {
        newSet.add(key);
      }
      return newSet;
    });
  };

  const createSegmentPath = (categoryIndex: number, level: number): string => {
    const startAngle = categoryIndex * angleStep - Math.PI / 2;
    const endAngle = (categoryIndex + 1) * angleStep - Math.PI / 2;
    
    const innerRadius = minRadius + ((maxRadius - minRadius) / levels) * (level - 1);
    const outerRadius = minRadius + ((maxRadius - minRadius) / levels) * level;

    const x1 = centerX + innerRadius * Math.cos(startAngle);
    const y1 = centerY + innerRadius * Math.sin(startAngle);
    const x2 = centerX + outerRadius * Math.cos(startAngle);
    const y2 = centerY + outerRadius * Math.sin(startAngle);
    const x3 = centerX + outerRadius * Math.cos(endAngle);
    const y3 = centerY + outerRadius * Math.sin(endAngle);
    const x4 = centerX + innerRadius * Math.cos(endAngle);
    const y4 = centerY + innerRadius * Math.sin(endAngle);

    return `
      M ${x1} ${y1}
      L ${x2} ${y2}
      A ${outerRadius} ${outerRadius} 0 0 1 ${x3} ${y3}
      L ${x4} ${y4}
      A ${innerRadius} ${innerRadius} 0 0 0 ${x1} ${y1}
      Z
    `;
  };

  const getLabelPosition = (index: number) => {
    const angle = index * angleStep - Math.PI / 2 + angleStep / 2;
    const labelRadius = maxRadius + 30;
    let deltaX = labelRadius * Math.cos(angle);
    let deltaY = labelRadius * Math.sin(angle);



    const x = centerX + deltaX;
    const y = centerY + deltaY;

    // Определяем textAnchor для лучшего выравнивания
    let textAnchor: "start" | "middle" | "end" = "middle";
    if (deltaX > 20) {
      textAnchor = "start";
    } else if (deltaX < -20) {
      textAnchor = "end";
    }

    return { x, y, textAnchor };
  };

  return (
    <div className="flex items-center justify-center w-full h-full" fill="#EDE7D8">
      <svg width="1500" height="700" viewBox="0 0 500 700" className="max-w-full max-h-full">
        {/* Background */}
        <rect width="2000" height="2000" fill="#F9F2E0" />

        {/* Fillable segments - рисуем первыми, чтобы они были под линиями */}
        {categories.map((_, categoryIndex) =>
          Array.from({ length: levels }, (_, levelIndex) => {
            const level = levelIndex + 1;
            const key = `${categoryIndex}-${level}`;
            const isFilled = filledSegments.has(key);

            return (
              <path
                key={key}
                d={createSegmentPath(categoryIndex, level)}
                fill={isFilled ? "#F2572B" : "transparent"}
                stroke="none"
                className="cursor-pointer hover:fill-[#F2572B] hover:opacity-30 transition-all"
                onClick={() => toggleSegment(categoryIndex, level)}
              />
            );
          })
        )}

        {/* Concentric circles */}
        {Array.from({ length: levels }, (_, i) => {
          const radius = minRadius + ((maxRadius - minRadius) / levels) * (i + 1);
          return (
            <circle
              key={`circle-${i}`}
              cx={centerX}
              cy={centerY}
              r={radius}
              fill="none"
              stroke="#2C3B4E"
              strokeWidth="1"
              pointerEvents="none"
            />
          );
        })}

        {/* Radial lines */}
        {categories.map((_, i) => {
          const angle = i * angleStep - Math.PI / 2;
          const x = centerX + maxRadius * Math.cos(angle);
          const y = centerY + maxRadius * Math.sin(angle);
          return (
            <line
              key={`line-${i}`}
              x1={centerX}
              y1={centerY}
              x2={x}
              y2={y}
              stroke="#2C3B4E"
              strokeWidth="1"
              pointerEvents="none"
            />
          );
        })}

        {/* Category labels */}
        {categories.map((category, i) => {
          const { x, y, textAnchor } = getLabelPosition(i);
          return (
            <text
              key={`label-${i}`}
              x={x}
              y={y}
              textAnchor={textAnchor}
              dominantBaseline="middle"
              className="text-[24px] fill-[#2C3B4E] pointer-events-none select-none"
              style={{ fontFamily: 'Lora, serif' }}
            >
              {category}
            </text>
          );
        })}

        {/* Center circle */}
        <circle
          cx={centerX}
          cy={centerY}
          r={minRadius}
          fill="#EDE7D8"
          stroke="#2C3B4E"
          strokeWidth="1"
          pointerEvents="none"
        />
      </svg>
    </div>
  );
}