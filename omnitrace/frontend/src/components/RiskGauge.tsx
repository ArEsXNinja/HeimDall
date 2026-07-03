import React from 'react';

interface RiskGaugeProps {
    score: number; // 0 to 100
    level: string;
    factors: string[];
}

export default function RiskGauge({ score, level, factors }: RiskGaugeProps) {
    const getColor = () => {
        if (score < 25) return 'text-green-500 bg-green-500/20 border-green-500/50';
        if (score < 50) return 'text-yellow-500 bg-yellow-500/20 border-yellow-500/50';
        if (score < 75) return 'text-orange-500 bg-orange-500/20 border-orange-500/50';
        return 'text-red-500 bg-red-500/20 border-red-500/50';
    };

    const getStrokeColor = () => {
        if (score < 25) return '#22c55e'; // green-500
        if (score < 50) return '#eab308'; // yellow-500
        if (score < 75) return '#f97316'; // orange-500
        return '#ef4444'; // red-500
    };

    const radius = 40;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (score / 100) * circumference;

    return (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 flex flex-col md:flex-row gap-6 items-center shadow-lg">
            
            {/* Circular Gauge */}
            <div className="relative flex items-center justify-center">
                <svg className="w-32 h-32 transform -rotate-90">
                    {/* Background circle */}
                    <circle
                        cx="64"
                        cy="64"
                        r={radius}
                        stroke="currentColor"
                        strokeWidth="8"
                        fill="transparent"
                        className="text-gray-800"
                    />
                    {/* Progress circle */}
                    <circle
                        cx="64"
                        cy="64"
                        r={radius}
                        stroke={getStrokeColor()}
                        strokeWidth="8"
                        fill="transparent"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                        className="transition-all duration-1000 ease-out"
                        strokeLinecap="round"
                    />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-black">{score}</span>
                </div>
            </div>

            {/* Information */}
            <div className="flex-1 space-y-3">
                <div>
                    <h3 className="text-sm text-gray-400 uppercase tracking-wider font-semibold">Overall Risk Level</h3>
                    <div className={`mt-1 inline-flex px-3 py-1 rounded border text-sm font-bold ${getColor()}`}>
                        {level}
                    </div>
                </div>

                {factors.length > 0 && (
                    <div className="pt-2 border-t border-gray-800">
                        <p className="text-xs text-gray-500 mb-2">Contributing Factors:</p>
                        <ul className="text-sm space-y-1">
                            {factors.map((factor, idx) => (
                                <li key={idx} className="flex items-start gap-2 text-gray-300">
                                    <span className="text-red-400 mt-0.5">•</span>
                                    {factor}
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        </div>
    );
}
