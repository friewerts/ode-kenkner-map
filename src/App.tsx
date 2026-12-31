import logo from './assets/logo.svg';
import Admin from './components/Admin/Admin';
import MapComponent from './components/Map/Map';

const isAdmin = window.location.hash === '#verwalten';

const App: React.FC = () => (
  <>
    <header className="header">
      <img src={logo} alt="Oldsum – Friesisch und gut" />
    </header>
    {isAdmin ? <Admin /> : <MapComponent />}
  </>
);

// The hash can also be typed in while the map is open.
window.addEventListener('hashchange', () => window.location.reload());

export default App;
