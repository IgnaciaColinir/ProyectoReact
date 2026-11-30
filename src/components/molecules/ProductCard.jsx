import React from 'react';
import { Button } from '../atoms/Button';
import { useNavigate } from 'react-router-dom';

export const ProductCard = ({
  id,
  image,
  titulo,
  nombre,
  marca,
  nombreMarca,
  precio,
  price,
}) => {
  const navigate = useNavigate();

  const tituloFinal = titulo || nombre || '';
  const marcaFinal = marca || nombreMarca || '';
  const precioFinal = precio ?? price ?? 0;

  const detalledelpath = () => {
    navigate(`/producto/${id}`);
  };

  return (
    <div className="caluga-producto">
      <div className="imagen-producto">
        <img src={image} alt={tituloFinal} />
      </div>
      <h3 className="producto-titulo">{tituloFinal}</h3>
      <span className="marca-producto">{marcaFinal}</span>
      <span className="precio-producto">${precioFinal}</span>
      <Button
        variant="primary"
        className="btn-full"
        onClick={detalledelpath}
      >
        DETALLES
      </Button>
    </div>
  );
};