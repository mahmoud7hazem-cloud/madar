import React from 'react';
import { useApp } from '../state/AppContext';
import AlMasarHome from '../designs/homes/AlMasarHome';
import AlexandriaHome from '../designs/homes/AlexandriaHome';
import DaftarHome from '../designs/homes/DaftarHome';
import BawsalaHome from '../designs/homes/BawsalaHome';

const HomePage: React.FC = () => {
  const { design } = useApp();

  switch (design) {
    case 'alexandria':
      return <AlexandriaHome />;
    case 'daftar':
      return <DaftarHome />;
    case 'bawsala':
      return <BawsalaHome />;
    case 'al-masar':
    default:
      return <AlMasarHome />;
  }
};

export default HomePage;
