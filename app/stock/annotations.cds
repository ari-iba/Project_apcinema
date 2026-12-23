using AdminService as service from '../../srv/admin-service';

annotate service.Products with {
  name  @title: 'Name'  @Common.FieldControl: fieldControl;
  price @Common.FieldControl: fieldControl;
};

annotate service.Products with @(
  UI.CreateHidden     : { $edmJson: { $Not: { $Path: '/UserInfo/isManager' } } },
  UI.DeleteHidden     : { $edmJson: { $Not: { $Path: '/UserInfo/isManager' } } },
  UI.LineItem         : [
    { Value: name, Label: 'Name' },
    { Value: price, Label: 'Price' },
    { Value: stock, Label: 'Stock', Criticality: stockCriticality }
  ],
  UI.SelectionFields  : [name],
  UI.HeaderInfo       : {
    TypeName      : 'Product',
    TypeNamePlural: 'Products',
    Title         : { Value: name }
  },
  UI.FieldGroup #General: {
    Data: [
      { Value: name, Label: 'Name' }
    ]
  },
  UI.FieldGroup #Stock: {
    Data: [
      { Value: price, Label: 'Price' },
      { Value: stock, Label: 'Stock' }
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
