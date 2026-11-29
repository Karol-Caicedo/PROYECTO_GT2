import {
  registerDecorator,
  type ValidationArguments,
  type ValidationOptions,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';
import {
  PASSWORD_POLICY_DESCRIPTION,
  validatePasswordPolicy,
} from '@up/shared';

@ValidatorConstraint({ name: 'isValidPassword', async: false })
export class IsValidPasswordConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return (
      typeof value === 'string' && validatePasswordPolicy(value).length === 0
    );
  }

  defaultMessage(args: ValidationArguments): string {
    if (typeof args.value !== 'string') {
      return PASSWORD_POLICY_DESCRIPTION;
    }

    const errors = validatePasswordPolicy(args.value);
    return errors.length > 0 ? errors.join(' ') : PASSWORD_POLICY_DESCRIPTION;
  }
}

export function IsValidPassword(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return (object: object, propertyName: string | symbol): void => {
    registerDecorator({
      target: object.constructor,
      propertyName: String(propertyName),
      options: validationOptions,
      constraints: [],
      validator: IsValidPasswordConstraint,
    });
  };
}
