const transitions = {
  recebido: new Set(['em_preparacao', 'cancelado']),
  em_preparacao: new Set(['saiu_para_entrega', 'cancelado']),
  saiu_para_entrega: new Set(['entregue']),
  entregue: new Set(),
  cancelado: new Set(),
};

function canTransitionOrder(from, to) {
  return transitions[from]?.has(to) === true;
}

module.exports = { canTransitionOrder };
