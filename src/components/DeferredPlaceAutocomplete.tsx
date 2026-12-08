import React, { Suspense } from 'react';
import type { PlaceAutocompleteProps } from './PlaceAutocomplete';

const DeferredPlaceAutocomplete = React.lazy(() =>
  import('./PlaceAutocomplete').then((module) => ({ default: module.PlaceAutocomplete }))
);

/**
 * Keep geocoding/search code out of the main booking modal chunk.
 * The fallback remains a fully controlled input, so typing is preserved while
 * the small autocomplete module is loading.
 */
export const PlaceAutocomplete: React.FC<PlaceAutocompleteProps> = (props) => (
  <Suspense
    fallback={
      <input
        id={props.id}
        type="text"
        name="street-address"
        required
        autoFocus={props.autoFocus}
        autoComplete={(props.autoComplete || 'street-address').startsWith('section-') ? (props.autoComplete || 'street-address') : `section-${props.id} ${props.autoComplete || 'street-address'}`}
        onKeyDown={props.onKeyDown}
        onBlur={props.onBlur}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={false}
        placeholder={props.placeholder}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        className={props.className}
      />
    }
  >
    <DeferredPlaceAutocomplete {...props} />
  </Suspense>
);
