using AdminService as service from '../../srv/admin-service';

annotate service.Products with {
  name  @title: 'Name';
  price @title: 'Price';
  stock @title: 'Stock';
};

annotate service.Products with @(
  UI.LineItem         : [
    { Value: name },
    { Value: price },
    { Value: stock, Criticality: stockCriticality }
  ],
  UI.SelectionFields  : [name],
  UI.HeaderInfo       : {
    TypeName      : 'Product',
    TypeNamePlural: 'Products',
    Title         : { Value: name }
  },
  UI.FieldGroup #General: {
    Data: [
      { Value: name }
    ]
  },
  UI.FieldGroup #Stock: {
    Data: [
      { Value: price },
      { Value: stock }
    ]
  },
  UI.Facets           : [
    {
      $Type : 'UI.ReferenceFacet',
      ID    : 'General',
      Label : 'General',
      Target: '@UI.FieldGroup#General'
    },
    {
      $Type : 'UI.ReferenceFacet',
      ID    : 'Stock',
      Label : 'Price and stock',
      Target: '@UI.FieldGroup#Stock'
    }
  ]
);
