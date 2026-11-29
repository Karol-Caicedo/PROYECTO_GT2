import { Injectable } from '@nestjs/common';
import argon2 from 'argon2';

const ARGON2_OPTIONS: argon2.HashOptions = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

const DUMMY_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$X6Rt07DconSU+C/Ye8GiZA$M84mmwFPBdiNWL8U3XAoE+H6bW2TwlD8q7NGmDfSeAU';

@Injectable()
export class PasswordService {
  hash(password: string): Promise<string> {
    return argon2.hash(password, ARGON2_OPTIONS);
  }

  verify(hash: string, password: string): Promise<boolean> {
    return argon2.verify(hash, password);
  }

  verifyDummy(password: string): Promise<boolean> {
    return argon2.verify(DUMMY_HASH, password);
  }
}
