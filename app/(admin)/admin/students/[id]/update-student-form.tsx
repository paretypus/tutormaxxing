"use client";

import { useActionState } from "react";
import { updateStudentAction } from "@/app/(admin)/admin/students/actions";
import { FormError, FormSuccess } from "@/components/forms/feedback";
import { useFormResetKey } from "@/components/forms/form-reset";
import { cardClass, primaryButtonClass } from "@/components/forms/styles";
import type { StudentView } from "@/src/modules/students";
import type { ActionFormState } from "@/src/shared/forms/types";
import { StudentProfileFields } from "../profile-fields";

export function UpdateStudentForm({ student }: { student: StudentView }) {
  const [state, formAction, isPending] = useActionState<ActionFormState, FormData>(
    updateStudentAction,
    {},
  );
  const formResetKey = useFormResetKey(state);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} noValidate className={`space-y-5 ${cardClass}`}>
      <input type="hidden" name="studentProfileId" value={student.id} />
      <h2 className="text-lg font-semibold text-shine-charcoal">Student profile</h2>

      <FormError message={state.error} />
      <FormSuccess message={state.successMessage} />

      <StudentProfileFields
        errors={errors}
        resetKey={formResetKey}
        defaults={{
          name: student.name,
          grade: student.grade,
          school: student.school,
          phone: student.phone ?? "",
          englishLevel: student.englishLevel,
          guardianName: student.guardianName ?? "",
          guardianContact: student.guardianContact ?? "",
          depositStatus: student.depositStatus ?? "",
        }}
      />

      <button type="submit" disabled={isPending} className={primaryButtonClass}>
        {isPending ? "Saving changes…" : "Save student"}
      </button>
    </form>
  );
}
