import React from 'react';
import { IconBook, IconBriefcase, IconCode, IconCpu, IconDatabase, IconMonitor, IconPenTool, IconPieChart, IconTerminal, IconAward } from './Icons';

export default function FloatingBackground() {
  const icons = [
    { Icon: IconBook, top: '10%', left: '5%', size: 48, rotation: -15, color: 'var(--indigo-500)', delay: '0s' },
    { Icon: IconMonitor, top: '25%', right: '8%', size: 56, rotation: 10, color: 'var(--blue-500)', delay: '1s' },
    { Icon: IconPenTool, top: '50%', left: '8%', size: 40, rotation: 45, color: 'var(--violet-500)', delay: '2s' },
    { Icon: IconDatabase, top: '75%', right: '12%', size: 64, rotation: -10, color: 'var(--teal-500)', delay: '0.5s' },
    { Icon: IconBriefcase, top: '85%', left: '15%', size: 52, rotation: 15, color: 'var(--blue-400)', delay: '1.5s' },
    { Icon: IconPieChart, top: '15%', left: '45%', size: 44, rotation: -5, color: 'var(--indigo-400)', delay: '2.5s' },
    { Icon: IconCode, top: '65%', left: '50%', size: 60, rotation: 20, color: 'var(--violet-400)', delay: '0.8s' },
    { Icon: IconCpu, top: '40%', right: '25%', size: 48, rotation: -20, color: 'var(--teal-400)', delay: '1.8s' },
    { Icon: IconTerminal, top: '5%', right: '35%', size: 40, rotation: 10, color: 'var(--blue-600)', delay: '0.2s' },
    { Icon: IconAward, top: '90%', right: '40%', size: 50, rotation: -12, color: 'var(--indigo-600)', delay: '2.2s' },
    // More icons
    { Icon: IconMonitor, top: '12%', right: '60%', size: 42, rotation: -25, color: 'var(--violet-400)', delay: '3.1s' },
    { Icon: IconBook, top: '80%', right: '30%', size: 38, rotation: 35, color: 'var(--teal-400)', delay: '1.2s' },
    { Icon: IconCode, top: '35%', left: '20%', size: 45, rotation: -10, color: 'var(--blue-400)', delay: '2.8s' },
    { Icon: IconPieChart, top: '55%', right: '45%', size: 36, rotation: 18, color: 'var(--indigo-500)', delay: '0.9s' },
    { Icon: IconBriefcase, top: '5%', left: '25%', size: 48, rotation: -5, color: 'var(--teal-600)', delay: '1.7s' },
    { Icon: IconCpu, top: '95%', left: '35%', size: 55, rotation: 15, color: 'var(--blue-500)', delay: '0.3s' },
    { Icon: IconTerminal, top: '30%', right: '45%', size: 42, rotation: -30, color: 'var(--violet-500)', delay: '2.4s' },
    { Icon: IconPenTool, top: '60%', right: '5%', size: 50, rotation: 25, color: 'var(--indigo-400)', delay: '1.1s' },
    { Icon: IconAward, top: '20%', left: '75%', size: 40, rotation: -15, color: 'var(--blue-600)', delay: '3.5s' },
    { Icon: IconDatabase, top: '70%', left: '85%', size: 45, rotation: 5, color: 'var(--teal-500)', delay: '0.6s' },
    { Icon: IconBook, top: '45%', left: '80%', size: 35, rotation: -40, color: 'var(--violet-400)', delay: '2.1s' },
    { Icon: IconMonitor, top: '85%', right: '65%', size: 50, rotation: 12, color: 'var(--indigo-500)', delay: '1.4s' },
    { Icon: IconCode, top: '15%', right: '15%', size: 52, rotation: 45, color: 'var(--teal-400)', delay: '2.9s' },
    { Icon: IconPieChart, top: '50%', left: '30%', size: 38, rotation: -8, color: 'var(--blue-500)', delay: '0.4s' }
  ];

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      pointerEvents: 'none',
      zIndex: -1, // Strictly behind everything
      overflow: 'hidden'
    }}>
      {icons.map((item, idx) => {
        const { Icon, top, left, right, bottom, size, rotation, color, delay } = item;
        return (
          <div key={idx} style={{
            position: 'absolute',
            top, left, right, bottom,
            color,
            opacity: 0.12, // Very subtle but visible
            '--rot': `${rotation}deg`,
            animation: `float-icon 6s ease-in-out infinite alternate ${delay}`
          }}>
            <Icon size={size} strokeWidth={1.5} />
          </div>
        );
      })}
    </div>
  );
}
