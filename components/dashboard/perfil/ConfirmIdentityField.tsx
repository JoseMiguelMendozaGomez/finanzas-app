import { Input } from "@/components/ui";

interface ConfirmIdentityFieldProps {
  id: string;
  /** false si la cuenta entró con Google y no tiene contraseña. */
  hasPassword: boolean;
  errors?: Record<string, string[]>;
}

/** Campo para confirmar una acción peligrosa: la contraseña, o el correo si no hay contraseña. */
export default function ConfirmIdentityField({ id, hasPassword, errors }: ConfirmIdentityFieldProps) {
  return hasPassword ? (
    <Input
      id={id}
      name="password"
      label="Escribe tu contraseña para confirmar"
      type="password"
      autoComplete="current-password"
      autoFocus
      error={errors?.password?.[0]}
    />
  ) : (
    <Input
      id={id}
      name="confirmEmail"
      label="Escribe tu correo para confirmar"
      type="email"
      autoComplete="off"
      autoFocus
      error={errors?.confirmEmail?.[0]}
    />
  );
}
