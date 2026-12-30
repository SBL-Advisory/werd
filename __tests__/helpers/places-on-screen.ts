import { View } from 'react-native';

type Place = { top: number; bottom: number };
type Props = Record<string, unknown>;

/** Says where views are on the screen, by their props, which Jest does not know. */
export function placesOnScreen(placeOf: (props: Props) => Place | undefined): void {
  const views = (View as unknown as { prototype: object }).prototype;
  Object.assign(views, {
    getBoundingClientRect(this: { props: Props }) {
      return placeOf(this.props) ?? { top: 0, bottom: 0 };
    },
  });
}
