import React, { lazy, Suspense } from "react";
export default function dynamic(loader: any) {
  const Component = lazy(loader);
  return function Dynamic(props: any) {
    return (
      <Suspense fallback={null}>
        <Component {...props} />
      </Suspense>
    );
  };
}
