import { render, screen } from '@testing-library/react-native';
import HomeScreen from '../app/index';

describe('HomeScreen', () => {
  it('muestra el nombre de la app y la versión de core', async () => {
    await render(<HomeScreen />);
    expect(screen.getByText('smartpos')).toBeTruthy();
    expect(screen.getByText('core 0.0.0')).toBeTruthy();
  });
});
