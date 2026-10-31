import React from 'react';
import { Check } from 'lucide-react';

export type WizardStepId = 1 | 2 | 3 | 4;

interface StepItem {
  id: WizardStepId;
  label: string;
}

const STEPS: StepItem[] = [
  { id: 1, label: 'Content' },
  { id: 2, label: 'Logo' },
  { id: 3, label: 'Style' },
  { id: 4, label: 'Export' },
];

interface WizardStepperProps {
  currentStep: WizardStepId;
  completedSteps: Set<WizardStepId>;
  onStepClick: (step: WizardStepId) => void;
  canNavigateToStep?: (step: WizardStepId) => boolean;
}

export const WizardStepper: React.FC<WizardStepperProps> = ({
  currentStep,
  completedSteps,
  onStepClick,
  canNavigateToStep = () => true,
}) => {
  return (
    <nav aria-label="Progress Stepper" className="w-full">
      <ol className="flex items-center justify-between w-full">
        {STEPS.map((step, idx) => {
          const isActive = currentStep === step.id;
          const isCompleted = (completedSteps.has(step.id) || step.id < currentStep) && !isActive;
          const isAccessible = step.id <= currentStep || (completedSteps.has(step.id) && canNavigateToStep(step.id));

          return (
            <React.Fragment key={step.id}>
              <li className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!isAccessible}
                  onClick={() => onStepClick(step.id)}
                  aria-current={isActive ? 'step' : undefined}
                  className={`flex items-center gap-2 p-0.5 rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4D3A] ${
                    isAccessible ? 'cursor-pointer hover:opacity-90' : 'cursor-default opacity-60'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-xs font-bold transition-all shrink-0 text-center leading-none ${
                      isCompleted || isActive
                        ? 'bg-[#1F4D3A] text-white'
                        : 'border border-[#D1D5DB] text-[#9CA3AF] bg-transparent'
                    }`}
                  >
                    {isCompleted ? (
                      <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                    ) : (
                      <span className="block leading-none select-none translate-y-[-0.5px]">
                        {step.id}
                      </span>
                    )}
                  </span>
                  <span
                    className={`text-xs sm:text-sm transition-colors ${
                      isActive
                        ? 'text-[#16211B] font-bold'
                        : isCompleted
                        ? 'text-[#16211B] font-medium'
                        : 'text-[#9CA3AF] font-normal'
                    }`}
                  >
                    {step.label}
                  </span>
                </button>
              </li>

              {/* Connecting line */}
              {idx < STEPS.length - 1 && (
                <div
                  aria-hidden="true"
                  className={`flex-1 mx-2 sm:mx-3 h-[2px] rounded-full transition-colors ${
                    step.id < currentStep ? 'bg-[#1F4D3A]' : 'bg-[#E4E2D9]'
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </ol>
    </nav>
  );
};
