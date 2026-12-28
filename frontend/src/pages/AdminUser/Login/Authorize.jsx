import React, { useEffect } from 'react';
import { useSearchParams } from '@umijs/max';

export default function Authorize() {
  const [searchParams] = useSearchParams();

  useEffect(() => {
    if (window.parent) {
      window.parent.postMessage(
        {
          action: 'authorize',
          data: {
            code: searchParams.get('code'),
            error: searchParams.get('error'),
          },
        },
        '*',
      );
    }
  }, []);
  return <div />;
}
