import { FieldError } from "@/components/forms/feedback";
import { inputClass, labelClass } from "@/components/forms/styles";
import {
  ENGLISH_LEVEL_LABELS,
  ENGLISH_LEVELS,
  type EnglishLevel,
} from "@/src/modules/students/domain/profile";

export interface StudentProfileDefaults {
  name?: string;
  grade?: string;
  school?: string;
  phone?: string;
  englishLevel?: EnglishLevel;
  guardianName?: string;
  guardianContact?: string;
  depositStatus?: string;
}

export function StudentProfileFields({
  errors,
  defaults = {},
}: {
  errors: Record<string, string>;
  defaults?: StudentProfileDefaults;
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <label htmlFor="student-name" className={labelClass}>
            Name
          </label>
          <input
            id="student-name"
            name="name"
            type="text"
            required
            defaultValue={defaults.name ?? ""}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "student-name-error" : undefined}
            className={inputClass}
          />
          <FieldError id="student-name-error" message={errors.name} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="student-grade" className={labelClass}>
            Grade
          </label>
          <input
            id="student-grade"
            name="grade"
            type="text"
            required
            placeholder="e.g. Form 2"
            defaultValue={defaults.grade ?? ""}
            aria-invalid={Boolean(errors.grade)}
            aria-describedby={errors.grade ? "student-grade-error" : undefined}
            className={inputClass}
          />
          <FieldError id="student-grade-error" message={errors.grade} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="student-school" className={labelClass}>
            School
          </label>
          <input
            id="student-school"
            name="school"
            type="text"
            required
            defaultValue={defaults.school ?? ""}
            aria-invalid={Boolean(errors.school)}
            aria-describedby={errors.school ? "student-school-error" : undefined}
            className={inputClass}
          />
          <FieldError id="student-school-error" message={errors.school} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="student-phone" className={labelClass}>
            Phone (optional)
          </label>
          <input
            id="student-phone"
            name="phone"
            type="tel"
            defaultValue={defaults.phone ?? ""}
            className={inputClass}
          />
          <FieldError id="student-phone-error" message={errors.phone} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="student-english-level" className={labelClass}>
            English level
          </label>
          <select
            id="student-english-level"
            name="englishLevel"
            defaultValue={defaults.englishLevel ?? "BASIC"}
            aria-invalid={Boolean(errors.englishLevel)}
            aria-describedby={errors.englishLevel ? "student-english-level-error" : undefined}
            className={inputClass}
          >
            {ENGLISH_LEVELS.map((level) => (
              <option key={level} value={level}>
                {ENGLISH_LEVEL_LABELS[level]}
              </option>
            ))}
          </select>
          <FieldError id="student-english-level-error" message={errors.englishLevel} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <label htmlFor="student-guardian-name" className={labelClass}>
            Guardian name (optional)
          </label>
          <input
            id="student-guardian-name"
            name="guardianName"
            type="text"
            defaultValue={defaults.guardianName ?? ""}
            className={inputClass}
          />
          <FieldError id="student-guardian-name-error" message={errors.guardianName} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="student-guardian-contact" className={labelClass}>
            Guardian contact (optional)
          </label>
          <input
            id="student-guardian-contact"
            name="guardianContact"
            type="text"
            defaultValue={defaults.guardianContact ?? ""}
            className={inputClass}
          />
          <FieldError id="student-guardian-contact-error" message={errors.guardianContact} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="student-deposit" className={labelClass}>
            Deposit status (optional)
          </label>
          <input
            id="student-deposit"
            name="depositStatus"
            type="text"
            placeholder="e.g. Paid, Pending"
            defaultValue={defaults.depositStatus ?? ""}
            className={inputClass}
          />
          <FieldError id="student-deposit-error" message={errors.depositStatus} />
        </div>
      </div>
    </div>
  );
}
