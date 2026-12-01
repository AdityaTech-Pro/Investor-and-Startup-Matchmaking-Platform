import Routing from './Routing'
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { AuthProvider } from './context/AuthContext';

const App = () => {
  return (
    <AuthProvider>
      <Routing />
      <ToastContainer/>
    </AuthProvider>
  )
}

export default App