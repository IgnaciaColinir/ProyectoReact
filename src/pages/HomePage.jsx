import React from 'react';
import { HomeTemplate } from '../components/Templates/HomeTemplate';

export const HomePage = ({ productos, categorias, todosLosProductos }) => {
  return (
    <HomeTemplate
      productos={productos}
      categorias={categorias}
      todosLosProductos={todosLosProductos ?? productos}
    />
  );
};