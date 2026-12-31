import logo from './assets/logo.svg';
import Admin from './components/Admin/Admin';
import MapComponent from './components/Map/Map';

const isAdmin = window.location.pathname === '/verwalten';

const App: React.FC = () => (
  <>
    <header className="header">
      <img src={logo} alt="Oldsum – Friesisch und gut" />
    </header>
    {isAdmin ? <Admin /> : <MapComponent />}
  </>
);

export default App;
