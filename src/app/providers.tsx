'use client';

import Link from 'next/link';
import {Theme} from '@astryxdesign/core/theme';
import {LinkProvider} from '@astryxdesign/core/Link';
import {ToastViewport} from '@astryxdesign/core/Toast';
import {coffeeBeansTheme} from '@/theme/coffee-beans.js';

export function Providers({children}: {children: React.ReactNode}) {
  return (
    <Theme theme={coffeeBeansTheme} mode="light">
      <LinkProvider component={Link}>
        <ToastViewport position="bottomEnd" maxVisible={4}>
          {children}
        </ToastViewport>
      </LinkProvider>
    </Theme>
  );
}
