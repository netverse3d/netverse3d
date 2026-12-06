/* eslint-disable no-unused-vars, no-unreachable, no-redeclare, no-useless-assignment */
'use strict';
export const validateCityMap = validate20;
const schema31 = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://netverse3d.github.io/contracts/world/v1/city-map.schema.json',
  title: 'City map',
  'x-status': 'draft',
  type: 'object',
  additionalProperties: false,
  properties: {
    id: { type: 'string', minLength: 1 },
    name: { type: 'string', minLength: 1 },
    grid: { const: 4 },
    districts: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          id: { type: 'string', minLength: 1 },
          name: { type: 'string', minLength: 1 },
          origin: {
            type: 'array',
            prefixItems: [{ type: 'integer' }, { type: 'integer' }],
            items: false,
            minItems: 2,
            maxItems: 2,
          },
          blocks: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                ref: { type: 'string', minLength: 1 },
                at: {
                  type: 'array',
                  prefixItems: [{ type: 'integer' }, { type: 'integer' }],
                  items: false,
                  minItems: 2,
                  maxItems: 2,
                },
                rotation: { enum: [0, 90, 180, 270] },
              },
              required: ['ref', 'at', 'rotation'],
            },
          },
          roads: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                id: { type: 'string', minLength: 1 },
                tier: { enum: ['alley', 'two-lane', 'avenue'] },
                from: {
                  type: 'array',
                  prefixItems: [{ type: 'integer' }, { type: 'integer' }],
                  items: false,
                  minItems: 2,
                  maxItems: 2,
                },
                to: {
                  type: 'array',
                  prefixItems: [{ type: 'integer' }, { type: 'integer' }],
                  items: false,
                  minItems: 2,
                  maxItems: 2,
                },
                lanes: {
                  type: 'object',
                  additionalProperties: false,
                  properties: {
                    forward: { type: 'integer', minimum: 1, maximum: 4 },
                    backward: { type: 'integer', minimum: 0, maximum: 4 },
                  },
                  required: ['forward', 'backward'],
                },
              },
              required: ['id', 'tier', 'from', 'to'],
              if: { properties: { tier: { enum: ['two-lane', 'avenue'] } }, required: ['tier'] },
              then: { required: ['lanes'] },
            },
          },
          junctions: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                id: { type: 'string', minLength: 1 },
                at: {
                  type: 'array',
                  prefixItems: [{ type: 'integer' }, { type: 'integer' }],
                  items: false,
                  minItems: 2,
                  maxItems: 2,
                },
                kind: { enum: ['tee', 'cross'] },
                arms: {
                  type: 'array',
                  items: {
                    type: 'object',
                    additionalProperties: false,
                    properties: {
                      id: { enum: ['north', 'east', 'south', 'west'] },
                      road: { type: 'string', minLength: 1 },
                      crossing: { type: 'boolean' },
                      stopLine: { type: 'number', minimum: 0 },
                    },
                    required: ['id', 'road', 'crossing', 'stopLine'],
                  },
                  minItems: 3,
                  maxItems: 4,
                },
                signal: {
                  anyOf: [
                    {
                      type: 'object',
                      additionalProperties: false,
                      properties: {
                        order: {
                          type: 'array',
                          items: { enum: ['north', 'east', 'south', 'west'] },
                          minItems: 1,
                          uniqueItems: true,
                        },
                        green: { type: 'number', exclusiveMinimum: 0 },
                        yellow: { type: 'number', exclusiveMinimum: 0 },
                        allRed: { type: 'number', exclusiveMinimum: 0 },
                        offset: { type: 'number' },
                      },
                      required: ['order', 'green', 'yellow', 'allRed', 'offset'],
                    },
                    { type: 'null' },
                  ],
                },
              },
              required: ['id', 'at', 'kind', 'arms', 'signal'],
            },
          },
          lots: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                id: { type: 'string', minLength: 1 },
                at: {
                  type: 'array',
                  prefixItems: [{ type: 'integer' }, { type: 'integer' }],
                  items: false,
                  minItems: 2,
                  maxItems: 2,
                },
                size: {
                  type: 'array',
                  prefixItems: [
                    { type: 'integer', minimum: 1 },
                    { type: 'integer', minimum: 1 },
                  ],
                  items: false,
                  minItems: 2,
                  maxItems: 2,
                },
                kind: { enum: ['shop', 'house', 'landmark', 'park', 'empty'] },
                facing: { enum: ['north', 'east', 'south', 'west'] },
                shop: { type: 'string', minLength: 1 },
                components: {
                  type: 'array',
                  items: {
                    type: 'object',
                    additionalProperties: false,
                    properties: {
                      kit: { type: 'string', minLength: 1 },
                      slot: { type: 'string', minLength: 1 },
                      variant: { type: 'string', minLength: 1 },
                      at: {
                        type: 'array',
                        prefixItems: [{ type: 'number' }, { type: 'number' }],
                        items: false,
                        minItems: 2,
                        maxItems: 2,
                      },
                      facing: { enum: ['north', 'east', 'south', 'west'] },
                    },
                    required: ['kit', 'slot', 'variant'],
                  },
                },
              },
              required: ['id', 'at', 'size', 'kind', 'facing', 'components'],
            },
          },
        },
        required: ['id', 'name', 'origin', 'blocks', 'roads', 'junctions', 'lots'],
      },
    },
    pending: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          kit: { type: 'string', minLength: 1 },
          slot: { type: 'string', minLength: 1 },
          variant: { type: 'string', minLength: 1 },
          issue: { type: 'integer', minimum: 1 },
        },
        required: ['kit', 'slot', 'issue'],
      },
    },
  },
  required: ['id', 'name', 'grid', 'districts'],
};
const func1 = function ucs2length(str) {
  const len = str.length;
  let length = 0;
  let pos = 0;
  let value;
  while (pos < len) {
    length++;
    value = str.charCodeAt(pos++);
    if (value >= 0xd800 && value <= 0xdbff && pos < len) {
      value = str.charCodeAt(pos);
      if ((value & 0xfc00) === 0xdc00) pos++;
    }
  }
  return length;
};
const func0 = function equal(a, b) {
  if (a === b) return true;

  if (a && b && typeof a == 'object' && typeof b == 'object') {
    if (a.constructor !== b.constructor) return false;

    var length, i, keys;
    if (Array.isArray(a)) {
      length = a.length;
      if (length != b.length) return false;
      for (i = length; i-- !== 0;) if (!equal(a[i], b[i])) return false;
      return true;
    }

    if (a.constructor === RegExp) return a.source === b.source && a.flags === b.flags;
    if (a.valueOf !== Object.prototype.valueOf) return a.valueOf() === b.valueOf();
    if (a.toString !== Object.prototype.toString) return a.toString() === b.toString();

    keys = Object.keys(a);
    length = keys.length;
    if (length !== Object.keys(b).length) return false;

    for (i = length; i-- !== 0;)
      if (!Object.prototype.hasOwnProperty.call(b, keys[i])) return false;

    for (i = length; i-- !== 0;) {
      var key = keys[i];

      if (!equal(a[key], b[key])) return false;
    }

    return true;
  }

  return a !== a && b !== b;
};

function validate20(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data, dynamicAnchors = {} } = {},
) {
  /*# sourceURL="https://netverse3d.github.io/contracts/world/v1/city-map.schema.json" */ let vErrors =
    null;
  let errors = 0;
  const evaluated0 = validate20.evaluated;
  if (evaluated0.dynamicProps) {
    evaluated0.props = undefined;
  }
  if (evaluated0.dynamicItems) {
    evaluated0.items = undefined;
  }
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.id === undefined && (missing0 = 'id')) ||
        (data.name === undefined && (missing0 = 'name')) ||
        (data.grid === undefined && (missing0 = 'grid')) ||
        (data.districts === undefined && (missing0 = 'districts'))
      ) {
        validate20.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(
            key0 === 'id' ||
            key0 === 'name' ||
            key0 === 'grid' ||
            key0 === 'districts' ||
            key0 === 'pending'
          )) {
            validate20.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== undefined) {
            let data0 = data.id;
            const _errs2 = errors;
            if (errors === _errs2) {
              if (typeof data0 === 'string') {
                if (func1(data0) < 1) {
                  validate20.errors = [
                    {
                      instancePath: instancePath + '/id',
                      schemaPath: '#/properties/id/minLength',
                      keyword: 'minLength',
                      params: { limit: 1 },
                      message: 'must NOT have fewer than 1 characters',
                    },
                  ];
                  return false;
                }
              } else {
                validate20.errors = [
                  {
                    instancePath: instancePath + '/id',
                    schemaPath: '#/properties/id/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  },
                ];
                return false;
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.name !== undefined) {
              let data1 = data.name;
              const _errs4 = errors;
              if (errors === _errs4) {
                if (typeof data1 === 'string') {
                  if (func1(data1) < 1) {
                    validate20.errors = [
                      {
                        instancePath: instancePath + '/name',
                        schemaPath: '#/properties/name/minLength',
                        keyword: 'minLength',
                        params: { limit: 1 },
                        message: 'must NOT have fewer than 1 characters',
                      },
                    ];
                    return false;
                  }
                } else {
                  validate20.errors = [
                    {
                      instancePath: instancePath + '/name',
                      schemaPath: '#/properties/name/type',
                      keyword: 'type',
                      params: { type: 'string' },
                      message: 'must be string',
                    },
                  ];
                  return false;
                }
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.grid !== undefined) {
                const _errs6 = errors;
                if (4 !== data.grid) {
                  validate20.errors = [
                    {
                      instancePath: instancePath + '/grid',
                      schemaPath: '#/properties/grid/const',
                      keyword: 'const',
                      params: { allowedValue: 4 },
                      message: 'must be equal to constant',
                    },
                  ];
                  return false;
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.districts !== undefined) {
                  let data3 = data.districts;
                  const _errs7 = errors;
                  if (errors === _errs7) {
                    if (Array.isArray(data3)) {
                      var valid1 = true;
                      const len0 = data3.length;
                      for (let i0 = 0; i0 < len0; i0++) {
                        let data4 = data3[i0];
                        const _errs9 = errors;
                        if (errors === _errs9) {
                          if (data4 && typeof data4 == 'object' && !Array.isArray(data4)) {
                            let missing1;
                            if (
                              (data4.id === undefined && (missing1 = 'id')) ||
                              (data4.name === undefined && (missing1 = 'name')) ||
                              (data4.origin === undefined && (missing1 = 'origin')) ||
                              (data4.blocks === undefined && (missing1 = 'blocks')) ||
                              (data4.roads === undefined && (missing1 = 'roads')) ||
                              (data4.junctions === undefined && (missing1 = 'junctions')) ||
                              (data4.lots === undefined && (missing1 = 'lots'))
                            ) {
                              validate20.errors = [
                                {
                                  instancePath: instancePath + '/districts/' + i0,
                                  schemaPath: '#/properties/districts/items/required',
                                  keyword: 'required',
                                  params: { missingProperty: missing1 },
                                  message: "must have required property '" + missing1 + "'",
                                },
                              ];
                              return false;
                            } else {
                              const _errs11 = errors;
                              for (const key1 in data4) {
                                if (!(
                                  key1 === 'id' ||
                                  key1 === 'name' ||
                                  key1 === 'origin' ||
                                  key1 === 'blocks' ||
                                  key1 === 'roads' ||
                                  key1 === 'junctions' ||
                                  key1 === 'lots'
                                )) {
                                  validate20.errors = [
                                    {
                                      instancePath: instancePath + '/districts/' + i0,
                                      schemaPath:
                                        '#/properties/districts/items/additionalProperties',
                                      keyword: 'additionalProperties',
                                      params: { additionalProperty: key1 },
                                      message: 'must NOT have additional properties',
                                    },
                                  ];
                                  return false;
                                  break;
                                }
                              }
                              if (_errs11 === errors) {
                                if (data4.id !== undefined) {
                                  let data5 = data4.id;
                                  const _errs12 = errors;
                                  if (errors === _errs12) {
                                    if (typeof data5 === 'string') {
                                      if (func1(data5) < 1) {
                                        validate20.errors = [
                                          {
                                            instancePath: instancePath + '/districts/' + i0 + '/id',
                                            schemaPath:
                                              '#/properties/districts/items/properties/id/minLength',
                                            keyword: 'minLength',
                                            params: { limit: 1 },
                                            message: 'must NOT have fewer than 1 characters',
                                          },
                                        ];
                                        return false;
                                      }
                                    } else {
                                      validate20.errors = [
                                        {
                                          instancePath: instancePath + '/districts/' + i0 + '/id',
                                          schemaPath:
                                            '#/properties/districts/items/properties/id/type',
                                          keyword: 'type',
                                          params: { type: 'string' },
                                          message: 'must be string',
                                        },
                                      ];
                                      return false;
                                    }
                                  }
                                  var valid2 = _errs12 === errors;
                                } else {
                                  var valid2 = true;
                                }
                                if (valid2) {
                                  if (data4.name !== undefined) {
                                    let data6 = data4.name;
                                    const _errs14 = errors;
                                    if (errors === _errs14) {
                                      if (typeof data6 === 'string') {
                                        if (func1(data6) < 1) {
                                          validate20.errors = [
                                            {
                                              instancePath:
                                                instancePath + '/districts/' + i0 + '/name',
                                              schemaPath:
                                                '#/properties/districts/items/properties/name/minLength',
                                              keyword: 'minLength',
                                              params: { limit: 1 },
                                              message: 'must NOT have fewer than 1 characters',
                                            },
                                          ];
                                          return false;
                                        }
                                      } else {
                                        validate20.errors = [
                                          {
                                            instancePath:
                                              instancePath + '/districts/' + i0 + '/name',
                                            schemaPath:
                                              '#/properties/districts/items/properties/name/type',
                                            keyword: 'type',
                                            params: { type: 'string' },
                                            message: 'must be string',
                                          },
                                        ];
                                        return false;
                                      }
                                    }
                                    var valid2 = _errs14 === errors;
                                  } else {
                                    var valid2 = true;
                                  }
                                  if (valid2) {
                                    if (data4.origin !== undefined) {
                                      let data7 = data4.origin;
                                      const _errs16 = errors;
                                      if (errors === _errs16) {
                                        if (Array.isArray(data7)) {
                                          if (data7.length > 2) {
                                            validate20.errors = [
                                              {
                                                instancePath:
                                                  instancePath + '/districts/' + i0 + '/origin',
                                                schemaPath:
                                                  '#/properties/districts/items/properties/origin/maxItems',
                                                keyword: 'maxItems',
                                                params: { limit: 2 },
                                                message: 'must NOT have more than 2 items',
                                              },
                                            ];
                                            return false;
                                          } else {
                                            if (data7.length < 2) {
                                              validate20.errors = [
                                                {
                                                  instancePath:
                                                    instancePath + '/districts/' + i0 + '/origin',
                                                  schemaPath:
                                                    '#/properties/districts/items/properties/origin/minItems',
                                                  keyword: 'minItems',
                                                  params: { limit: 2 },
                                                  message: 'must NOT have fewer than 2 items',
                                                },
                                              ];
                                              return false;
                                            } else {
                                              const len1 = data7.length;
                                              if (len1 > 0) {
                                                let data8 = data7[0];
                                                const _errs18 = errors;
                                                if (!(
                                                  typeof data8 == 'number' &&
                                                  !(data8 % 1) &&
                                                  !isNaN(data8) &&
                                                  isFinite(data8)
                                                )) {
                                                  validate20.errors = [
                                                    {
                                                      instancePath:
                                                        instancePath +
                                                        '/districts/' +
                                                        i0 +
                                                        '/origin/0',
                                                      schemaPath:
                                                        '#/properties/districts/items/properties/origin/prefixItems/0/type',
                                                      keyword: 'type',
                                                      params: { type: 'integer' },
                                                      message: 'must be integer',
                                                    },
                                                  ];
                                                  return false;
                                                }
                                                var valid3 = _errs18 === errors;
                                              }
                                              if (valid3) {
                                                if (len1 > 1) {
                                                  let data9 = data7[1];
                                                  const _errs20 = errors;
                                                  if (!(
                                                    typeof data9 == 'number' &&
                                                    !(data9 % 1) &&
                                                    !isNaN(data9) &&
                                                    isFinite(data9)
                                                  )) {
                                                    validate20.errors = [
                                                      {
                                                        instancePath:
                                                          instancePath +
                                                          '/districts/' +
                                                          i0 +
                                                          '/origin/1',
                                                        schemaPath:
                                                          '#/properties/districts/items/properties/origin/prefixItems/1/type',
                                                        keyword: 'type',
                                                        params: { type: 'integer' },
                                                        message: 'must be integer',
                                                      },
                                                    ];
                                                    return false;
                                                  }
                                                  var valid3 = _errs20 === errors;
                                                }
                                                if (valid3) {
                                                  const len2 = data7.length;
                                                  if (!(len2 <= 2)) {
                                                    validate20.errors = [
                                                      {
                                                        instancePath:
                                                          instancePath +
                                                          '/districts/' +
                                                          i0 +
                                                          '/origin',
                                                        schemaPath:
                                                          '#/properties/districts/items/properties/origin/items',
                                                        keyword: 'items',
                                                        params: { limit: 2 },
                                                        message: 'must NOT have more than 2 items',
                                                      },
                                                    ];
                                                    return false;
                                                  }
                                                }
                                              }
                                            }
                                          }
                                        } else {
                                          validate20.errors = [
                                            {
                                              instancePath:
                                                instancePath + '/districts/' + i0 + '/origin',
                                              schemaPath:
                                                '#/properties/districts/items/properties/origin/type',
                                              keyword: 'type',
                                              params: { type: 'array' },
                                              message: 'must be array',
                                            },
                                          ];
                                          return false;
                                        }
                                      }
                                      var valid2 = _errs16 === errors;
                                    } else {
                                      var valid2 = true;
                                    }
                                    if (valid2) {
                                      if (data4.blocks !== undefined) {
                                        let data10 = data4.blocks;
                                        const _errs22 = errors;
                                        if (errors === _errs22) {
                                          if (Array.isArray(data10)) {
                                            var valid4 = true;
                                            const len3 = data10.length;
                                            for (let i1 = 0; i1 < len3; i1++) {
                                              let data11 = data10[i1];
                                              const _errs24 = errors;
                                              if (errors === _errs24) {
                                                if (
                                                  data11 &&
                                                  typeof data11 == 'object' &&
                                                  !Array.isArray(data11)
                                                ) {
                                                  let missing2;
                                                  if (
                                                    (data11.ref === undefined &&
                                                      (missing2 = 'ref')) ||
                                                    (data11.at === undefined &&
                                                      (missing2 = 'at')) ||
                                                    (data11.rotation === undefined &&
                                                      (missing2 = 'rotation'))
                                                  ) {
                                                    validate20.errors = [
                                                      {
                                                        instancePath:
                                                          instancePath +
                                                          '/districts/' +
                                                          i0 +
                                                          '/blocks/' +
                                                          i1,
                                                        schemaPath:
                                                          '#/properties/districts/items/properties/blocks/items/required',
                                                        keyword: 'required',
                                                        params: { missingProperty: missing2 },
                                                        message:
                                                          "must have required property '" +
                                                          missing2 +
                                                          "'",
                                                      },
                                                    ];
                                                    return false;
                                                  } else {
                                                    const _errs26 = errors;
                                                    for (const key2 in data11) {
                                                      if (!(
                                                        key2 === 'ref' ||
                                                        key2 === 'at' ||
                                                        key2 === 'rotation'
                                                      )) {
                                                        validate20.errors = [
                                                          {
                                                            instancePath:
                                                              instancePath +
                                                              '/districts/' +
                                                              i0 +
                                                              '/blocks/' +
                                                              i1,
                                                            schemaPath:
                                                              '#/properties/districts/items/properties/blocks/items/additionalProperties',
                                                            keyword: 'additionalProperties',
                                                            params: { additionalProperty: key2 },
                                                            message:
                                                              'must NOT have additional properties',
                                                          },
                                                        ];
                                                        return false;
                                                        break;
                                                      }
                                                    }
                                                    if (_errs26 === errors) {
                                                      if (data11.ref !== undefined) {
                                                        let data12 = data11.ref;
                                                        const _errs27 = errors;
                                                        if (errors === _errs27) {
                                                          if (typeof data12 === 'string') {
                                                            if (func1(data12) < 1) {
                                                              validate20.errors = [
                                                                {
                                                                  instancePath:
                                                                    instancePath +
                                                                    '/districts/' +
                                                                    i0 +
                                                                    '/blocks/' +
                                                                    i1 +
                                                                    '/ref',
                                                                  schemaPath:
                                                                    '#/properties/districts/items/properties/blocks/items/properties/ref/minLength',
                                                                  keyword: 'minLength',
                                                                  params: { limit: 1 },
                                                                  message:
                                                                    'must NOT have fewer than 1 characters',
                                                                },
                                                              ];
                                                              return false;
                                                            }
                                                          } else {
                                                            validate20.errors = [
                                                              {
                                                                instancePath:
                                                                  instancePath +
                                                                  '/districts/' +
                                                                  i0 +
                                                                  '/blocks/' +
                                                                  i1 +
                                                                  '/ref',
                                                                schemaPath:
                                                                  '#/properties/districts/items/properties/blocks/items/properties/ref/type',
                                                                keyword: 'type',
                                                                params: { type: 'string' },
                                                                message: 'must be string',
                                                              },
                                                            ];
                                                            return false;
                                                          }
                                                        }
                                                        var valid5 = _errs27 === errors;
                                                      } else {
                                                        var valid5 = true;
                                                      }
                                                      if (valid5) {
                                                        if (data11.at !== undefined) {
                                                          let data13 = data11.at;
                                                          const _errs29 = errors;
                                                          if (errors === _errs29) {
                                                            if (Array.isArray(data13)) {
                                                              if (data13.length > 2) {
                                                                validate20.errors = [
                                                                  {
                                                                    instancePath:
                                                                      instancePath +
                                                                      '/districts/' +
                                                                      i0 +
                                                                      '/blocks/' +
                                                                      i1 +
                                                                      '/at',
                                                                    schemaPath:
                                                                      '#/properties/districts/items/properties/blocks/items/properties/at/maxItems',
                                                                    keyword: 'maxItems',
                                                                    params: { limit: 2 },
                                                                    message:
                                                                      'must NOT have more than 2 items',
                                                                  },
                                                                ];
                                                                return false;
                                                              } else {
                                                                if (data13.length < 2) {
                                                                  validate20.errors = [
                                                                    {
                                                                      instancePath:
                                                                        instancePath +
                                                                        '/districts/' +
                                                                        i0 +
                                                                        '/blocks/' +
                                                                        i1 +
                                                                        '/at',
                                                                      schemaPath:
                                                                        '#/properties/districts/items/properties/blocks/items/properties/at/minItems',
                                                                      keyword: 'minItems',
                                                                      params: { limit: 2 },
                                                                      message:
                                                                        'must NOT have fewer than 2 items',
                                                                    },
                                                                  ];
                                                                  return false;
                                                                } else {
                                                                  const len4 = data13.length;
                                                                  if (len4 > 0) {
                                                                    let data14 = data13[0];
                                                                    const _errs31 = errors;
                                                                    if (!(
                                                                      typeof data14 == 'number' &&
                                                                      !(data14 % 1) &&
                                                                      !isNaN(data14) &&
                                                                      isFinite(data14)
                                                                    )) {
                                                                      validate20.errors = [
                                                                        {
                                                                          instancePath:
                                                                            instancePath +
                                                                            '/districts/' +
                                                                            i0 +
                                                                            '/blocks/' +
                                                                            i1 +
                                                                            '/at/0',
                                                                          schemaPath:
                                                                            '#/properties/districts/items/properties/blocks/items/properties/at/prefixItems/0/type',
                                                                          keyword: 'type',
                                                                          params: {
                                                                            type: 'integer',
                                                                          },
                                                                          message:
                                                                            'must be integer',
                                                                        },
                                                                      ];
                                                                      return false;
                                                                    }
                                                                    var valid6 = _errs31 === errors;
                                                                  }
                                                                  if (valid6) {
                                                                    if (len4 > 1) {
                                                                      let data15 = data13[1];
                                                                      const _errs33 = errors;
                                                                      if (!(
                                                                        typeof data15 == 'number' &&
                                                                        !(data15 % 1) &&
                                                                        !isNaN(data15) &&
                                                                        isFinite(data15)
                                                                      )) {
                                                                        validate20.errors = [
                                                                          {
                                                                            instancePath:
                                                                              instancePath +
                                                                              '/districts/' +
                                                                              i0 +
                                                                              '/blocks/' +
                                                                              i1 +
                                                                              '/at/1',
                                                                            schemaPath:
                                                                              '#/properties/districts/items/properties/blocks/items/properties/at/prefixItems/1/type',
                                                                            keyword: 'type',
                                                                            params: {
                                                                              type: 'integer',
                                                                            },
                                                                            message:
                                                                              'must be integer',
                                                                          },
                                                                        ];
                                                                        return false;
                                                                      }
                                                                      var valid6 =
                                                                        _errs33 === errors;
                                                                    }
                                                                    if (valid6) {
                                                                      const len5 = data13.length;
                                                                      if (!(len5 <= 2)) {
                                                                        validate20.errors = [
                                                                          {
                                                                            instancePath:
                                                                              instancePath +
                                                                              '/districts/' +
                                                                              i0 +
                                                                              '/blocks/' +
                                                                              i1 +
                                                                              '/at',
                                                                            schemaPath:
                                                                              '#/properties/districts/items/properties/blocks/items/properties/at/items',
                                                                            keyword: 'items',
                                                                            params: { limit: 2 },
                                                                            message:
                                                                              'must NOT have more than 2 items',
                                                                          },
                                                                        ];
                                                                        return false;
                                                                      }
                                                                    }
                                                                  }
                                                                }
                                                              }
                                                            } else {
                                                              validate20.errors = [
                                                                {
                                                                  instancePath:
                                                                    instancePath +
                                                                    '/districts/' +
                                                                    i0 +
                                                                    '/blocks/' +
                                                                    i1 +
                                                                    '/at',
                                                                  schemaPath:
                                                                    '#/properties/districts/items/properties/blocks/items/properties/at/type',
                                                                  keyword: 'type',
                                                                  params: { type: 'array' },
                                                                  message: 'must be array',
                                                                },
                                                              ];
                                                              return false;
                                                            }
                                                          }
                                                          var valid5 = _errs29 === errors;
                                                        } else {
                                                          var valid5 = true;
                                                        }
                                                        if (valid5) {
                                                          if (data11.rotation !== undefined) {
                                                            let data16 = data11.rotation;
                                                            const _errs35 = errors;
                                                            if (!(
                                                              data16 === 0 ||
                                                              data16 === 90 ||
                                                              data16 === 180 ||
                                                              data16 === 270
                                                            )) {
                                                              validate20.errors = [
                                                                {
                                                                  instancePath:
                                                                    instancePath +
                                                                    '/districts/' +
                                                                    i0 +
                                                                    '/blocks/' +
                                                                    i1 +
                                                                    '/rotation',
                                                                  schemaPath:
                                                                    '#/properties/districts/items/properties/blocks/items/properties/rotation/enum',
                                                                  keyword: 'enum',
                                                                  params: {
                                                                    allowedValues:
                                                                      schema31.properties.districts
                                                                        .items.properties.blocks
                                                                        .items.properties.rotation
                                                                        .enum,
                                                                  },
                                                                  message:
                                                                    'must be equal to one of the allowed values',
                                                                },
                                                              ];
                                                              return false;
                                                            }
                                                            var valid5 = _errs35 === errors;
                                                          } else {
                                                            var valid5 = true;
                                                          }
                                                        }
                                                      }
                                                    }
                                                  }
                                                } else {
                                                  validate20.errors = [
                                                    {
                                                      instancePath:
                                                        instancePath +
                                                        '/districts/' +
                                                        i0 +
                                                        '/blocks/' +
                                                        i1,
                                                      schemaPath:
                                                        '#/properties/districts/items/properties/blocks/items/type',
                                                      keyword: 'type',
                                                      params: { type: 'object' },
                                                      message: 'must be object',
                                                    },
                                                  ];
                                                  return false;
                                                }
                                              }
                                              var valid4 = _errs24 === errors;
                                              if (!valid4) {
                                                break;
                                              }
                                            }
                                          } else {
                                            validate20.errors = [
                                              {
                                                instancePath:
                                                  instancePath + '/districts/' + i0 + '/blocks',
                                                schemaPath:
                                                  '#/properties/districts/items/properties/blocks/type',
                                                keyword: 'type',
                                                params: { type: 'array' },
                                                message: 'must be array',
                                              },
                                            ];
                                            return false;
                                          }
                                        }
                                        var valid2 = _errs22 === errors;
                                      } else {
                                        var valid2 = true;
                                      }
                                      if (valid2) {
                                        if (data4.roads !== undefined) {
                                          let data17 = data4.roads;
                                          const _errs36 = errors;
                                          if (errors === _errs36) {
                                            if (Array.isArray(data17)) {
                                              var valid7 = true;
                                              const len6 = data17.length;
                                              for (let i2 = 0; i2 < len6; i2++) {
                                                let data18 = data17[i2];
                                                const _errs38 = errors;
                                                const _errs40 = errors;
                                                let valid8 = true;
                                                const _errs41 = errors;
                                                if (
                                                  data18 &&
                                                  typeof data18 == 'object' &&
                                                  !Array.isArray(data18)
                                                ) {
                                                  let missing3;
                                                  if (
                                                    data18.tier === undefined &&
                                                    (missing3 = 'tier')
                                                  ) {
                                                    const err0 = {};
                                                    if (vErrors === null) {
                                                      vErrors = [err0];
                                                    } else {
                                                      vErrors.push(err0);
                                                    }
                                                    errors++;
                                                  } else {
                                                    if (data18.tier !== undefined) {
                                                      let data19 = data18.tier;
                                                      if (!(
                                                        data19 === 'two-lane' || data19 === 'avenue'
                                                      )) {
                                                        const err1 = {};
                                                        if (vErrors === null) {
                                                          vErrors = [err1];
                                                        } else {
                                                          vErrors.push(err1);
                                                        }
                                                        errors++;
                                                      }
                                                    }
                                                  }
                                                }
                                                var _valid0 = _errs41 === errors;
                                                errors = _errs40;
                                                if (vErrors !== null) {
                                                  if (_errs40) {
                                                    vErrors.length = _errs40;
                                                  } else {
                                                    vErrors = null;
                                                  }
                                                }
                                                if (_valid0) {
                                                  const _errs43 = errors;
                                                  if (
                                                    data18 &&
                                                    typeof data18 == 'object' &&
                                                    !Array.isArray(data18)
                                                  ) {
                                                    let missing4;
                                                    if (
                                                      data18.lanes === undefined &&
                                                      (missing4 = 'lanes')
                                                    ) {
                                                      validate20.errors = [
                                                        {
                                                          instancePath:
                                                            instancePath +
                                                            '/districts/' +
                                                            i0 +
                                                            '/roads/' +
                                                            i2,
                                                          schemaPath:
                                                            '#/properties/districts/items/properties/roads/items/then/required',
                                                          keyword: 'required',
                                                          params: { missingProperty: missing4 },
                                                          message:
                                                            "must have required property '" +
                                                            missing4 +
                                                            "'",
                                                        },
                                                      ];
                                                      return false;
                                                    }
                                                  }
                                                  var _valid0 = _errs43 === errors;
                                                  valid8 = _valid0;
                                                }
                                                if (!valid8) {
                                                  const err2 = {
                                                    instancePath:
                                                      instancePath +
                                                      '/districts/' +
                                                      i0 +
                                                      '/roads/' +
                                                      i2,
                                                    schemaPath:
                                                      '#/properties/districts/items/properties/roads/items/if',
                                                    keyword: 'if',
                                                    params: { failingKeyword: 'then' },
                                                    message: 'must match "then" schema',
                                                  };
                                                  if (vErrors === null) {
                                                    vErrors = [err2];
                                                  } else {
                                                    vErrors.push(err2);
                                                  }
                                                  errors++;
                                                  validate20.errors = vErrors;
                                                  return false;
                                                }
                                                if (errors === _errs38) {
                                                  if (
                                                    data18 &&
                                                    typeof data18 == 'object' &&
                                                    !Array.isArray(data18)
                                                  ) {
                                                    let missing5;
                                                    if (
                                                      (data18.id === undefined &&
                                                        (missing5 = 'id')) ||
                                                      (data18.tier === undefined &&
                                                        (missing5 = 'tier')) ||
                                                      (data18.from === undefined &&
                                                        (missing5 = 'from')) ||
                                                      (data18.to === undefined && (missing5 = 'to'))
                                                    ) {
                                                      validate20.errors = [
                                                        {
                                                          instancePath:
                                                            instancePath +
                                                            '/districts/' +
                                                            i0 +
                                                            '/roads/' +
                                                            i2,
                                                          schemaPath:
                                                            '#/properties/districts/items/properties/roads/items/required',
                                                          keyword: 'required',
                                                          params: { missingProperty: missing5 },
                                                          message:
                                                            "must have required property '" +
                                                            missing5 +
                                                            "'",
                                                        },
                                                      ];
                                                      return false;
                                                    } else {
                                                      const _errs44 = errors;
                                                      for (const key3 in data18) {
                                                        if (!(
                                                          key3 === 'id' ||
                                                          key3 === 'tier' ||
                                                          key3 === 'from' ||
                                                          key3 === 'to' ||
                                                          key3 === 'lanes'
                                                        )) {
                                                          validate20.errors = [
                                                            {
                                                              instancePath:
                                                                instancePath +
                                                                '/districts/' +
                                                                i0 +
                                                                '/roads/' +
                                                                i2,
                                                              schemaPath:
                                                                '#/properties/districts/items/properties/roads/items/additionalProperties',
                                                              keyword: 'additionalProperties',
                                                              params: { additionalProperty: key3 },
                                                              message:
                                                                'must NOT have additional properties',
                                                            },
                                                          ];
                                                          return false;
                                                          break;
                                                        }
                                                      }
                                                      if (_errs44 === errors) {
                                                        if (data18.id !== undefined) {
                                                          let data20 = data18.id;
                                                          const _errs45 = errors;
                                                          if (errors === _errs45) {
                                                            if (typeof data20 === 'string') {
                                                              if (func1(data20) < 1) {
                                                                validate20.errors = [
                                                                  {
                                                                    instancePath:
                                                                      instancePath +
                                                                      '/districts/' +
                                                                      i0 +
                                                                      '/roads/' +
                                                                      i2 +
                                                                      '/id',
                                                                    schemaPath:
                                                                      '#/properties/districts/items/properties/roads/items/properties/id/minLength',
                                                                    keyword: 'minLength',
                                                                    params: { limit: 1 },
                                                                    message:
                                                                      'must NOT have fewer than 1 characters',
                                                                  },
                                                                ];
                                                                return false;
                                                              }
                                                            } else {
                                                              validate20.errors = [
                                                                {
                                                                  instancePath:
                                                                    instancePath +
                                                                    '/districts/' +
                                                                    i0 +
                                                                    '/roads/' +
                                                                    i2 +
                                                                    '/id',
                                                                  schemaPath:
                                                                    '#/properties/districts/items/properties/roads/items/properties/id/type',
                                                                  keyword: 'type',
                                                                  params: { type: 'string' },
                                                                  message: 'must be string',
                                                                },
                                                              ];
                                                              return false;
                                                            }
                                                          }
                                                          var valid10 = _errs45 === errors;
                                                        } else {
                                                          var valid10 = true;
                                                        }
                                                        if (valid10) {
                                                          if (data18.tier !== undefined) {
                                                            let data21 = data18.tier;
                                                            const _errs47 = errors;
                                                            if (!(
                                                              data21 === 'alley' ||
                                                              data21 === 'two-lane' ||
                                                              data21 === 'avenue'
                                                            )) {
                                                              validate20.errors = [
                                                                {
                                                                  instancePath:
                                                                    instancePath +
                                                                    '/districts/' +
                                                                    i0 +
                                                                    '/roads/' +
                                                                    i2 +
                                                                    '/tier',
                                                                  schemaPath:
                                                                    '#/properties/districts/items/properties/roads/items/properties/tier/enum',
                                                                  keyword: 'enum',
                                                                  params: {
                                                                    allowedValues:
                                                                      schema31.properties.districts
                                                                        .items.properties.roads
                                                                        .items.properties.tier.enum,
                                                                  },
                                                                  message:
                                                                    'must be equal to one of the allowed values',
                                                                },
                                                              ];
                                                              return false;
                                                            }
                                                            var valid10 = _errs47 === errors;
                                                          } else {
                                                            var valid10 = true;
                                                          }
                                                          if (valid10) {
                                                            if (data18.from !== undefined) {
                                                              let data22 = data18.from;
                                                              const _errs48 = errors;
                                                              if (errors === _errs48) {
                                                                if (Array.isArray(data22)) {
                                                                  if (data22.length > 2) {
                                                                    validate20.errors = [
                                                                      {
                                                                        instancePath:
                                                                          instancePath +
                                                                          '/districts/' +
                                                                          i0 +
                                                                          '/roads/' +
                                                                          i2 +
                                                                          '/from',
                                                                        schemaPath:
                                                                          '#/properties/districts/items/properties/roads/items/properties/from/maxItems',
                                                                        keyword: 'maxItems',
                                                                        params: { limit: 2 },
                                                                        message:
                                                                          'must NOT have more than 2 items',
                                                                      },
                                                                    ];
                                                                    return false;
                                                                  } else {
                                                                    if (data22.length < 2) {
                                                                      validate20.errors = [
                                                                        {
                                                                          instancePath:
                                                                            instancePath +
                                                                            '/districts/' +
                                                                            i0 +
                                                                            '/roads/' +
                                                                            i2 +
                                                                            '/from',
                                                                          schemaPath:
                                                                            '#/properties/districts/items/properties/roads/items/properties/from/minItems',
                                                                          keyword: 'minItems',
                                                                          params: { limit: 2 },
                                                                          message:
                                                                            'must NOT have fewer than 2 items',
                                                                        },
                                                                      ];
                                                                      return false;
                                                                    } else {
                                                                      const len7 = data22.length;
                                                                      if (len7 > 0) {
                                                                        let data23 = data22[0];
                                                                        const _errs50 = errors;
                                                                        if (!(
                                                                          typeof data23 ==
                                                                            'number' &&
                                                                          !(data23 % 1) &&
                                                                          !isNaN(data23) &&
                                                                          isFinite(data23)
                                                                        )) {
                                                                          validate20.errors = [
                                                                            {
                                                                              instancePath:
                                                                                instancePath +
                                                                                '/districts/' +
                                                                                i0 +
                                                                                '/roads/' +
                                                                                i2 +
                                                                                '/from/0',
                                                                              schemaPath:
                                                                                '#/properties/districts/items/properties/roads/items/properties/from/prefixItems/0/type',
                                                                              keyword: 'type',
                                                                              params: {
                                                                                type: 'integer',
                                                                              },
                                                                              message:
                                                                                'must be integer',
                                                                            },
                                                                          ];
                                                                          return false;
                                                                        }
                                                                        var valid11 =
                                                                          _errs50 === errors;
                                                                      }
                                                                      if (valid11) {
                                                                        if (len7 > 1) {
                                                                          let data24 = data22[1];
                                                                          const _errs52 = errors;
                                                                          if (!(
                                                                            typeof data24 ==
                                                                              'number' &&
                                                                            !(data24 % 1) &&
                                                                            !isNaN(data24) &&
                                                                            isFinite(data24)
                                                                          )) {
                                                                            validate20.errors = [
                                                                              {
                                                                                instancePath:
                                                                                  instancePath +
                                                                                  '/districts/' +
                                                                                  i0 +
                                                                                  '/roads/' +
                                                                                  i2 +
                                                                                  '/from/1',
                                                                                schemaPath:
                                                                                  '#/properties/districts/items/properties/roads/items/properties/from/prefixItems/1/type',
                                                                                keyword: 'type',
                                                                                params: {
                                                                                  type: 'integer',
                                                                                },
                                                                                message:
                                                                                  'must be integer',
                                                                              },
                                                                            ];
                                                                            return false;
                                                                          }
                                                                          var valid11 =
                                                                            _errs52 === errors;
                                                                        }
                                                                        if (valid11) {
                                                                          const len8 =
                                                                            data22.length;
                                                                          if (!(len8 <= 2)) {
                                                                            validate20.errors = [
                                                                              {
                                                                                instancePath:
                                                                                  instancePath +
                                                                                  '/districts/' +
                                                                                  i0 +
                                                                                  '/roads/' +
                                                                                  i2 +
                                                                                  '/from',
                                                                                schemaPath:
                                                                                  '#/properties/districts/items/properties/roads/items/properties/from/items',
                                                                                keyword: 'items',
                                                                                params: {
                                                                                  limit: 2,
                                                                                },
                                                                                message:
                                                                                  'must NOT have more than 2 items',
                                                                              },
                                                                            ];
                                                                            return false;
                                                                          }
                                                                        }
                                                                      }
                                                                    }
                                                                  }
                                                                } else {
                                                                  validate20.errors = [
                                                                    {
                                                                      instancePath:
                                                                        instancePath +
                                                                        '/districts/' +
                                                                        i0 +
                                                                        '/roads/' +
                                                                        i2 +
                                                                        '/from',
                                                                      schemaPath:
                                                                        '#/properties/districts/items/properties/roads/items/properties/from/type',
                                                                      keyword: 'type',
                                                                      params: { type: 'array' },
                                                                      message: 'must be array',
                                                                    },
                                                                  ];
                                                                  return false;
                                                                }
                                                              }
                                                              var valid10 = _errs48 === errors;
                                                            } else {
                                                              var valid10 = true;
                                                            }
                                                            if (valid10) {
                                                              if (data18.to !== undefined) {
                                                                let data25 = data18.to;
                                                                const _errs54 = errors;
                                                                if (errors === _errs54) {
                                                                  if (Array.isArray(data25)) {
                                                                    if (data25.length > 2) {
                                                                      validate20.errors = [
                                                                        {
                                                                          instancePath:
                                                                            instancePath +
                                                                            '/districts/' +
                                                                            i0 +
                                                                            '/roads/' +
                                                                            i2 +
                                                                            '/to',
                                                                          schemaPath:
                                                                            '#/properties/districts/items/properties/roads/items/properties/to/maxItems',
                                                                          keyword: 'maxItems',
                                                                          params: { limit: 2 },
                                                                          message:
                                                                            'must NOT have more than 2 items',
                                                                        },
                                                                      ];
                                                                      return false;
                                                                    } else {
                                                                      if (data25.length < 2) {
                                                                        validate20.errors = [
                                                                          {
                                                                            instancePath:
                                                                              instancePath +
                                                                              '/districts/' +
                                                                              i0 +
                                                                              '/roads/' +
                                                                              i2 +
                                                                              '/to',
                                                                            schemaPath:
                                                                              '#/properties/districts/items/properties/roads/items/properties/to/minItems',
                                                                            keyword: 'minItems',
                                                                            params: { limit: 2 },
                                                                            message:
                                                                              'must NOT have fewer than 2 items',
                                                                          },
                                                                        ];
                                                                        return false;
                                                                      } else {
                                                                        const len9 = data25.length;
                                                                        if (len9 > 0) {
                                                                          let data26 = data25[0];
                                                                          const _errs56 = errors;
                                                                          if (!(
                                                                            typeof data26 ==
                                                                              'number' &&
                                                                            !(data26 % 1) &&
                                                                            !isNaN(data26) &&
                                                                            isFinite(data26)
                                                                          )) {
                                                                            validate20.errors = [
                                                                              {
                                                                                instancePath:
                                                                                  instancePath +
                                                                                  '/districts/' +
                                                                                  i0 +
                                                                                  '/roads/' +
                                                                                  i2 +
                                                                                  '/to/0',
                                                                                schemaPath:
                                                                                  '#/properties/districts/items/properties/roads/items/properties/to/prefixItems/0/type',
                                                                                keyword: 'type',
                                                                                params: {
                                                                                  type: 'integer',
                                                                                },
                                                                                message:
                                                                                  'must be integer',
                                                                              },
                                                                            ];
                                                                            return false;
                                                                          }
                                                                          var valid12 =
                                                                            _errs56 === errors;
                                                                        }
                                                                        if (valid12) {
                                                                          if (len9 > 1) {
                                                                            let data27 = data25[1];
                                                                            const _errs58 = errors;
                                                                            if (!(
                                                                              typeof data27 ==
                                                                                'number' &&
                                                                              !(data27 % 1) &&
                                                                              !isNaN(data27) &&
                                                                              isFinite(data27)
                                                                            )) {
                                                                              validate20.errors = [
                                                                                {
                                                                                  instancePath:
                                                                                    instancePath +
                                                                                    '/districts/' +
                                                                                    i0 +
                                                                                    '/roads/' +
                                                                                    i2 +
                                                                                    '/to/1',
                                                                                  schemaPath:
                                                                                    '#/properties/districts/items/properties/roads/items/properties/to/prefixItems/1/type',
                                                                                  keyword: 'type',
                                                                                  params: {
                                                                                    type: 'integer',
                                                                                  },
                                                                                  message:
                                                                                    'must be integer',
                                                                                },
                                                                              ];
                                                                              return false;
                                                                            }
                                                                            var valid12 =
                                                                              _errs58 === errors;
                                                                          }
                                                                          if (valid12) {
                                                                            const len10 =
                                                                              data25.length;
                                                                            if (!(len10 <= 2)) {
                                                                              validate20.errors = [
                                                                                {
                                                                                  instancePath:
                                                                                    instancePath +
                                                                                    '/districts/' +
                                                                                    i0 +
                                                                                    '/roads/' +
                                                                                    i2 +
                                                                                    '/to',
                                                                                  schemaPath:
                                                                                    '#/properties/districts/items/properties/roads/items/properties/to/items',
                                                                                  keyword: 'items',
                                                                                  params: {
                                                                                    limit: 2,
                                                                                  },
                                                                                  message:
                                                                                    'must NOT have more than 2 items',
                                                                                },
                                                                              ];
                                                                              return false;
                                                                            }
                                                                          }
                                                                        }
                                                                      }
                                                                    }
                                                                  } else {
                                                                    validate20.errors = [
                                                                      {
                                                                        instancePath:
                                                                          instancePath +
                                                                          '/districts/' +
                                                                          i0 +
                                                                          '/roads/' +
                                                                          i2 +
                                                                          '/to',
                                                                        schemaPath:
                                                                          '#/properties/districts/items/properties/roads/items/properties/to/type',
                                                                        keyword: 'type',
                                                                        params: { type: 'array' },
                                                                        message: 'must be array',
                                                                      },
                                                                    ];
                                                                    return false;
                                                                  }
                                                                }
                                                                var valid10 = _errs54 === errors;
                                                              } else {
                                                                var valid10 = true;
                                                              }
                                                              if (valid10) {
                                                                if (data18.lanes !== undefined) {
                                                                  let data28 = data18.lanes;
                                                                  const _errs60 = errors;
                                                                  if (errors === _errs60) {
                                                                    if (
                                                                      data28 &&
                                                                      typeof data28 == 'object' &&
                                                                      !Array.isArray(data28)
                                                                    ) {
                                                                      let missing6;
                                                                      if (
                                                                        (data28.forward ===
                                                                          undefined &&
                                                                          (missing6 = 'forward')) ||
                                                                        (data28.backward ===
                                                                          undefined &&
                                                                          (missing6 = 'backward'))
                                                                      ) {
                                                                        validate20.errors = [
                                                                          {
                                                                            instancePath:
                                                                              instancePath +
                                                                              '/districts/' +
                                                                              i0 +
                                                                              '/roads/' +
                                                                              i2 +
                                                                              '/lanes',
                                                                            schemaPath:
                                                                              '#/properties/districts/items/properties/roads/items/properties/lanes/required',
                                                                            keyword: 'required',
                                                                            params: {
                                                                              missingProperty:
                                                                                missing6,
                                                                            },
                                                                            message:
                                                                              "must have required property '" +
                                                                              missing6 +
                                                                              "'",
                                                                          },
                                                                        ];
                                                                        return false;
                                                                      } else {
                                                                        const _errs62 = errors;
                                                                        for (const key4 in data28) {
                                                                          if (!(
                                                                            key4 === 'forward' ||
                                                                            key4 === 'backward'
                                                                          )) {
                                                                            validate20.errors = [
                                                                              {
                                                                                instancePath:
                                                                                  instancePath +
                                                                                  '/districts/' +
                                                                                  i0 +
                                                                                  '/roads/' +
                                                                                  i2 +
                                                                                  '/lanes',
                                                                                schemaPath:
                                                                                  '#/properties/districts/items/properties/roads/items/properties/lanes/additionalProperties',
                                                                                keyword:
                                                                                  'additionalProperties',
                                                                                params: {
                                                                                  additionalProperty:
                                                                                    key4,
                                                                                },
                                                                                message:
                                                                                  'must NOT have additional properties',
                                                                              },
                                                                            ];
                                                                            return false;
                                                                            break;
                                                                          }
                                                                        }
                                                                        if (_errs62 === errors) {
                                                                          if (
                                                                            data28.forward !==
                                                                            undefined
                                                                          ) {
                                                                            let data29 =
                                                                              data28.forward;
                                                                            const _errs63 = errors;
                                                                            if (!(
                                                                              typeof data29 ==
                                                                                'number' &&
                                                                              !(data29 % 1) &&
                                                                              !isNaN(data29) &&
                                                                              isFinite(data29)
                                                                            )) {
                                                                              validate20.errors = [
                                                                                {
                                                                                  instancePath:
                                                                                    instancePath +
                                                                                    '/districts/' +
                                                                                    i0 +
                                                                                    '/roads/' +
                                                                                    i2 +
                                                                                    '/lanes/forward',
                                                                                  schemaPath:
                                                                                    '#/properties/districts/items/properties/roads/items/properties/lanes/properties/forward/type',
                                                                                  keyword: 'type',
                                                                                  params: {
                                                                                    type: 'integer',
                                                                                  },
                                                                                  message:
                                                                                    'must be integer',
                                                                                },
                                                                              ];
                                                                              return false;
                                                                            }
                                                                            if (
                                                                              errors === _errs63
                                                                            ) {
                                                                              if (
                                                                                typeof data29 ==
                                                                                  'number' &&
                                                                                isFinite(data29)
                                                                              ) {
                                                                                if (
                                                                                  data29 > 4 ||
                                                                                  isNaN(data29)
                                                                                ) {
                                                                                  validate20.errors =
                                                                                    [
                                                                                      {
                                                                                        instancePath:
                                                                                          instancePath +
                                                                                          '/districts/' +
                                                                                          i0 +
                                                                                          '/roads/' +
                                                                                          i2 +
                                                                                          '/lanes/forward',
                                                                                        schemaPath:
                                                                                          '#/properties/districts/items/properties/roads/items/properties/lanes/properties/forward/maximum',
                                                                                        keyword:
                                                                                          'maximum',
                                                                                        params: {
                                                                                          comparison:
                                                                                            '<=',
                                                                                          limit: 4,
                                                                                        },
                                                                                        message:
                                                                                          'must be <= 4',
                                                                                      },
                                                                                    ];
                                                                                  return false;
                                                                                } else {
                                                                                  if (
                                                                                    data29 < 1 ||
                                                                                    isNaN(data29)
                                                                                  ) {
                                                                                    validate20.errors =
                                                                                      [
                                                                                        {
                                                                                          instancePath:
                                                                                            instancePath +
                                                                                            '/districts/' +
                                                                                            i0 +
                                                                                            '/roads/' +
                                                                                            i2 +
                                                                                            '/lanes/forward',
                                                                                          schemaPath:
                                                                                            '#/properties/districts/items/properties/roads/items/properties/lanes/properties/forward/minimum',
                                                                                          keyword:
                                                                                            'minimum',
                                                                                          params: {
                                                                                            comparison:
                                                                                              '>=',
                                                                                            limit: 1,
                                                                                          },
                                                                                          message:
                                                                                            'must be >= 1',
                                                                                        },
                                                                                      ];
                                                                                    return false;
                                                                                  }
                                                                                }
                                                                              }
                                                                            }
                                                                            var valid13 =
                                                                              _errs63 === errors;
                                                                          } else {
                                                                            var valid13 = true;
                                                                          }
                                                                          if (valid13) {
                                                                            if (
                                                                              data28.backward !==
                                                                              undefined
                                                                            ) {
                                                                              let data30 =
                                                                                data28.backward;
                                                                              const _errs65 =
                                                                                errors;
                                                                              if (!(
                                                                                typeof data30 ==
                                                                                  'number' &&
                                                                                !(data30 % 1) &&
                                                                                !isNaN(data30) &&
                                                                                isFinite(data30)
                                                                              )) {
                                                                                validate20.errors =
                                                                                  [
                                                                                    {
                                                                                      instancePath:
                                                                                        instancePath +
                                                                                        '/districts/' +
                                                                                        i0 +
                                                                                        '/roads/' +
                                                                                        i2 +
                                                                                        '/lanes/backward',
                                                                                      schemaPath:
                                                                                        '#/properties/districts/items/properties/roads/items/properties/lanes/properties/backward/type',
                                                                                      keyword:
                                                                                        'type',
                                                                                      params: {
                                                                                        type: 'integer',
                                                                                      },
                                                                                      message:
                                                                                        'must be integer',
                                                                                    },
                                                                                  ];
                                                                                return false;
                                                                              }
                                                                              if (
                                                                                errors === _errs65
                                                                              ) {
                                                                                if (
                                                                                  typeof data30 ==
                                                                                    'number' &&
                                                                                  isFinite(data30)
                                                                                ) {
                                                                                  if (
                                                                                    data30 > 4 ||
                                                                                    isNaN(data30)
                                                                                  ) {
                                                                                    validate20.errors =
                                                                                      [
                                                                                        {
                                                                                          instancePath:
                                                                                            instancePath +
                                                                                            '/districts/' +
                                                                                            i0 +
                                                                                            '/roads/' +
                                                                                            i2 +
                                                                                            '/lanes/backward',
                                                                                          schemaPath:
                                                                                            '#/properties/districts/items/properties/roads/items/properties/lanes/properties/backward/maximum',
                                                                                          keyword:
                                                                                            'maximum',
                                                                                          params: {
                                                                                            comparison:
                                                                                              '<=',
                                                                                            limit: 4,
                                                                                          },
                                                                                          message:
                                                                                            'must be <= 4',
                                                                                        },
                                                                                      ];
                                                                                    return false;
                                                                                  } else {
                                                                                    if (
                                                                                      data30 < 0 ||
                                                                                      isNaN(data30)
                                                                                    ) {
                                                                                      validate20.errors =
                                                                                        [
                                                                                          {
                                                                                            instancePath:
                                                                                              instancePath +
                                                                                              '/districts/' +
                                                                                              i0 +
                                                                                              '/roads/' +
                                                                                              i2 +
                                                                                              '/lanes/backward',
                                                                                            schemaPath:
                                                                                              '#/properties/districts/items/properties/roads/items/properties/lanes/properties/backward/minimum',
                                                                                            keyword:
                                                                                              'minimum',
                                                                                            params:
                                                                                              {
                                                                                                comparison:
                                                                                                  '>=',
                                                                                                limit: 0,
                                                                                              },
                                                                                            message:
                                                                                              'must be >= 0',
                                                                                          },
                                                                                        ];
                                                                                      return false;
                                                                                    }
                                                                                  }
                                                                                }
                                                                              }
                                                                              var valid13 =
                                                                                _errs65 === errors;
                                                                            } else {
                                                                              var valid13 = true;
                                                                            }
                                                                          }
                                                                        }
                                                                      }
                                                                    } else {
                                                                      validate20.errors = [
                                                                        {
                                                                          instancePath:
                                                                            instancePath +
                                                                            '/districts/' +
                                                                            i0 +
                                                                            '/roads/' +
                                                                            i2 +
                                                                            '/lanes',
                                                                          schemaPath:
                                                                            '#/properties/districts/items/properties/roads/items/properties/lanes/type',
                                                                          keyword: 'type',
                                                                          params: {
                                                                            type: 'object',
                                                                          },
                                                                          message: 'must be object',
                                                                        },
                                                                      ];
                                                                      return false;
                                                                    }
                                                                  }
                                                                  var valid10 = _errs60 === errors;
                                                                } else {
                                                                  var valid10 = true;
                                                                }
                                                              }
                                                            }
                                                          }
                                                        }
                                                      }
                                                    }
                                                  } else {
                                                    validate20.errors = [
                                                      {
                                                        instancePath:
                                                          instancePath +
                                                          '/districts/' +
                                                          i0 +
                                                          '/roads/' +
                                                          i2,
                                                        schemaPath:
                                                          '#/properties/districts/items/properties/roads/items/type',
                                                        keyword: 'type',
                                                        params: { type: 'object' },
                                                        message: 'must be object',
                                                      },
                                                    ];
                                                    return false;
                                                  }
                                                }
                                                var valid7 = _errs38 === errors;
                                                if (!valid7) {
                                                  break;
                                                }
                                              }
                                            } else {
                                              validate20.errors = [
                                                {
                                                  instancePath:
                                                    instancePath + '/districts/' + i0 + '/roads',
                                                  schemaPath:
                                                    '#/properties/districts/items/properties/roads/type',
                                                  keyword: 'type',
                                                  params: { type: 'array' },
                                                  message: 'must be array',
                                                },
                                              ];
                                              return false;
                                            }
                                          }
                                          var valid2 = _errs36 === errors;
                                        } else {
                                          var valid2 = true;
                                        }
                                        if (valid2) {
                                          if (data4.junctions !== undefined) {
                                            let data31 = data4.junctions;
                                            const _errs67 = errors;
                                            if (errors === _errs67) {
                                              if (Array.isArray(data31)) {
                                                var valid14 = true;
                                                const len11 = data31.length;
                                                for (let i3 = 0; i3 < len11; i3++) {
                                                  let data32 = data31[i3];
                                                  const _errs69 = errors;
                                                  if (errors === _errs69) {
                                                    if (
                                                      data32 &&
                                                      typeof data32 == 'object' &&
                                                      !Array.isArray(data32)
                                                    ) {
                                                      let missing7;
                                                      if (
                                                        (data32.id === undefined &&
                                                          (missing7 = 'id')) ||
                                                        (data32.at === undefined &&
                                                          (missing7 = 'at')) ||
                                                        (data32.kind === undefined &&
                                                          (missing7 = 'kind')) ||
                                                        (data32.arms === undefined &&
                                                          (missing7 = 'arms')) ||
                                                        (data32.signal === undefined &&
                                                          (missing7 = 'signal'))
                                                      ) {
                                                        validate20.errors = [
                                                          {
                                                            instancePath:
                                                              instancePath +
                                                              '/districts/' +
                                                              i0 +
                                                              '/junctions/' +
                                                              i3,
                                                            schemaPath:
                                                              '#/properties/districts/items/properties/junctions/items/required',
                                                            keyword: 'required',
                                                            params: { missingProperty: missing7 },
                                                            message:
                                                              "must have required property '" +
                                                              missing7 +
                                                              "'",
                                                          },
                                                        ];
                                                        return false;
                                                      } else {
                                                        const _errs71 = errors;
                                                        for (const key5 in data32) {
                                                          if (!(
                                                            key5 === 'id' ||
                                                            key5 === 'at' ||
                                                            key5 === 'kind' ||
                                                            key5 === 'arms' ||
                                                            key5 === 'signal'
                                                          )) {
                                                            validate20.errors = [
                                                              {
                                                                instancePath:
                                                                  instancePath +
                                                                  '/districts/' +
                                                                  i0 +
                                                                  '/junctions/' +
                                                                  i3,
                                                                schemaPath:
                                                                  '#/properties/districts/items/properties/junctions/items/additionalProperties',
                                                                keyword: 'additionalProperties',
                                                                params: {
                                                                  additionalProperty: key5,
                                                                },
                                                                message:
                                                                  'must NOT have additional properties',
                                                              },
                                                            ];
                                                            return false;
                                                            break;
                                                          }
                                                        }
                                                        if (_errs71 === errors) {
                                                          if (data32.id !== undefined) {
                                                            let data33 = data32.id;
                                                            const _errs72 = errors;
                                                            if (errors === _errs72) {
                                                              if (typeof data33 === 'string') {
                                                                if (func1(data33) < 1) {
                                                                  validate20.errors = [
                                                                    {
                                                                      instancePath:
                                                                        instancePath +
                                                                        '/districts/' +
                                                                        i0 +
                                                                        '/junctions/' +
                                                                        i3 +
                                                                        '/id',
                                                                      schemaPath:
                                                                        '#/properties/districts/items/properties/junctions/items/properties/id/minLength',
                                                                      keyword: 'minLength',
                                                                      params: { limit: 1 },
                                                                      message:
                                                                        'must NOT have fewer than 1 characters',
                                                                    },
                                                                  ];
                                                                  return false;
                                                                }
                                                              } else {
                                                                validate20.errors = [
                                                                  {
                                                                    instancePath:
                                                                      instancePath +
                                                                      '/districts/' +
                                                                      i0 +
                                                                      '/junctions/' +
                                                                      i3 +
                                                                      '/id',
                                                                    schemaPath:
                                                                      '#/properties/districts/items/properties/junctions/items/properties/id/type',
                                                                    keyword: 'type',
                                                                    params: { type: 'string' },
                                                                    message: 'must be string',
                                                                  },
                                                                ];
                                                                return false;
                                                              }
                                                            }
                                                            var valid15 = _errs72 === errors;
                                                          } else {
                                                            var valid15 = true;
                                                          }
                                                          if (valid15) {
                                                            if (data32.at !== undefined) {
                                                              let data34 = data32.at;
                                                              const _errs74 = errors;
                                                              if (errors === _errs74) {
                                                                if (Array.isArray(data34)) {
                                                                  if (data34.length > 2) {
                                                                    validate20.errors = [
                                                                      {
                                                                        instancePath:
                                                                          instancePath +
                                                                          '/districts/' +
                                                                          i0 +
                                                                          '/junctions/' +
                                                                          i3 +
                                                                          '/at',
                                                                        schemaPath:
                                                                          '#/properties/districts/items/properties/junctions/items/properties/at/maxItems',
                                                                        keyword: 'maxItems',
                                                                        params: { limit: 2 },
                                                                        message:
                                                                          'must NOT have more than 2 items',
                                                                      },
                                                                    ];
                                                                    return false;
                                                                  } else {
                                                                    if (data34.length < 2) {
                                                                      validate20.errors = [
                                                                        {
                                                                          instancePath:
                                                                            instancePath +
                                                                            '/districts/' +
                                                                            i0 +
                                                                            '/junctions/' +
                                                                            i3 +
                                                                            '/at',
                                                                          schemaPath:
                                                                            '#/properties/districts/items/properties/junctions/items/properties/at/minItems',
                                                                          keyword: 'minItems',
                                                                          params: { limit: 2 },
                                                                          message:
                                                                            'must NOT have fewer than 2 items',
                                                                        },
                                                                      ];
                                                                      return false;
                                                                    } else {
                                                                      const len12 = data34.length;
                                                                      if (len12 > 0) {
                                                                        let data35 = data34[0];
                                                                        const _errs76 = errors;
                                                                        if (!(
                                                                          typeof data35 ==
                                                                            'number' &&
                                                                          !(data35 % 1) &&
                                                                          !isNaN(data35) &&
                                                                          isFinite(data35)
                                                                        )) {
                                                                          validate20.errors = [
                                                                            {
                                                                              instancePath:
                                                                                instancePath +
                                                                                '/districts/' +
                                                                                i0 +
                                                                                '/junctions/' +
                                                                                i3 +
                                                                                '/at/0',
                                                                              schemaPath:
                                                                                '#/properties/districts/items/properties/junctions/items/properties/at/prefixItems/0/type',
                                                                              keyword: 'type',
                                                                              params: {
                                                                                type: 'integer',
                                                                              },
                                                                              message:
                                                                                'must be integer',
                                                                            },
                                                                          ];
                                                                          return false;
                                                                        }
                                                                        var valid16 =
                                                                          _errs76 === errors;
                                                                      }
                                                                      if (valid16) {
                                                                        if (len12 > 1) {
                                                                          let data36 = data34[1];
                                                                          const _errs78 = errors;
                                                                          if (!(
                                                                            typeof data36 ==
                                                                              'number' &&
                                                                            !(data36 % 1) &&
                                                                            !isNaN(data36) &&
                                                                            isFinite(data36)
                                                                          )) {
                                                                            validate20.errors = [
                                                                              {
                                                                                instancePath:
                                                                                  instancePath +
                                                                                  '/districts/' +
                                                                                  i0 +
                                                                                  '/junctions/' +
                                                                                  i3 +
                                                                                  '/at/1',
                                                                                schemaPath:
                                                                                  '#/properties/districts/items/properties/junctions/items/properties/at/prefixItems/1/type',
                                                                                keyword: 'type',
                                                                                params: {
                                                                                  type: 'integer',
                                                                                },
                                                                                message:
                                                                                  'must be integer',
                                                                              },
                                                                            ];
                                                                            return false;
                                                                          }
                                                                          var valid16 =
                                                                            _errs78 === errors;
                                                                        }
                                                                        if (valid16) {
                                                                          const len13 =
                                                                            data34.length;
                                                                          if (!(len13 <= 2)) {
                                                                            validate20.errors = [
                                                                              {
                                                                                instancePath:
                                                                                  instancePath +
                                                                                  '/districts/' +
                                                                                  i0 +
                                                                                  '/junctions/' +
                                                                                  i3 +
                                                                                  '/at',
                                                                                schemaPath:
                                                                                  '#/properties/districts/items/properties/junctions/items/properties/at/items',
                                                                                keyword: 'items',
                                                                                params: {
                                                                                  limit: 2,
                                                                                },
                                                                                message:
                                                                                  'must NOT have more than 2 items',
                                                                              },
                                                                            ];
                                                                            return false;
                                                                          }
                                                                        }
                                                                      }
                                                                    }
                                                                  }
                                                                } else {
                                                                  validate20.errors = [
                                                                    {
                                                                      instancePath:
                                                                        instancePath +
                                                                        '/districts/' +
                                                                        i0 +
                                                                        '/junctions/' +
                                                                        i3 +
                                                                        '/at',
                                                                      schemaPath:
                                                                        '#/properties/districts/items/properties/junctions/items/properties/at/type',
                                                                      keyword: 'type',
                                                                      params: { type: 'array' },
                                                                      message: 'must be array',
                                                                    },
                                                                  ];
                                                                  return false;
                                                                }
                                                              }
                                                              var valid15 = _errs74 === errors;
                                                            } else {
                                                              var valid15 = true;
                                                            }
                                                            if (valid15) {
                                                              if (data32.kind !== undefined) {
                                                                let data37 = data32.kind;
                                                                const _errs80 = errors;
                                                                if (!(
                                                                  data37 === 'tee' ||
                                                                  data37 === 'cross'
                                                                )) {
                                                                  validate20.errors = [
                                                                    {
                                                                      instancePath:
                                                                        instancePath +
                                                                        '/districts/' +
                                                                        i0 +
                                                                        '/junctions/' +
                                                                        i3 +
                                                                        '/kind',
                                                                      schemaPath:
                                                                        '#/properties/districts/items/properties/junctions/items/properties/kind/enum',
                                                                      keyword: 'enum',
                                                                      params: {
                                                                        allowedValues:
                                                                          schema31.properties
                                                                            .districts.items
                                                                            .properties.junctions
                                                                            .items.properties.kind
                                                                            .enum,
                                                                      },
                                                                      message:
                                                                        'must be equal to one of the allowed values',
                                                                    },
                                                                  ];
                                                                  return false;
                                                                }
                                                                var valid15 = _errs80 === errors;
                                                              } else {
                                                                var valid15 = true;
                                                              }
                                                              if (valid15) {
                                                                if (data32.arms !== undefined) {
                                                                  let data38 = data32.arms;
                                                                  const _errs81 = errors;
                                                                  if (errors === _errs81) {
                                                                    if (Array.isArray(data38)) {
                                                                      if (data38.length > 4) {
                                                                        validate20.errors = [
                                                                          {
                                                                            instancePath:
                                                                              instancePath +
                                                                              '/districts/' +
                                                                              i0 +
                                                                              '/junctions/' +
                                                                              i3 +
                                                                              '/arms',
                                                                            schemaPath:
                                                                              '#/properties/districts/items/properties/junctions/items/properties/arms/maxItems',
                                                                            keyword: 'maxItems',
                                                                            params: { limit: 4 },
                                                                            message:
                                                                              'must NOT have more than 4 items',
                                                                          },
                                                                        ];
                                                                        return false;
                                                                      } else {
                                                                        if (data38.length < 3) {
                                                                          validate20.errors = [
                                                                            {
                                                                              instancePath:
                                                                                instancePath +
                                                                                '/districts/' +
                                                                                i0 +
                                                                                '/junctions/' +
                                                                                i3 +
                                                                                '/arms',
                                                                              schemaPath:
                                                                                '#/properties/districts/items/properties/junctions/items/properties/arms/minItems',
                                                                              keyword: 'minItems',
                                                                              params: { limit: 3 },
                                                                              message:
                                                                                'must NOT have fewer than 3 items',
                                                                            },
                                                                          ];
                                                                          return false;
                                                                        } else {
                                                                          var valid17 = true;
                                                                          const len14 =
                                                                            data38.length;
                                                                          for (
                                                                            let i4 = 0;
                                                                            i4 < len14;
                                                                            i4++
                                                                          ) {
                                                                            let data39 = data38[i4];
                                                                            const _errs83 = errors;
                                                                            if (
                                                                              errors === _errs83
                                                                            ) {
                                                                              if (
                                                                                data39 &&
                                                                                typeof data39 ==
                                                                                  'object' &&
                                                                                !Array.isArray(
                                                                                  data39,
                                                                                )
                                                                              ) {
                                                                                let missing8;
                                                                                if (
                                                                                  (data39.id ===
                                                                                    undefined &&
                                                                                    (missing8 =
                                                                                      'id')) ||
                                                                                  (data39.road ===
                                                                                    undefined &&
                                                                                    (missing8 =
                                                                                      'road')) ||
                                                                                  (data39.crossing ===
                                                                                    undefined &&
                                                                                    (missing8 =
                                                                                      'crossing')) ||
                                                                                  (data39.stopLine ===
                                                                                    undefined &&
                                                                                    (missing8 =
                                                                                      'stopLine'))
                                                                                ) {
                                                                                  validate20.errors =
                                                                                    [
                                                                                      {
                                                                                        instancePath:
                                                                                          instancePath +
                                                                                          '/districts/' +
                                                                                          i0 +
                                                                                          '/junctions/' +
                                                                                          i3 +
                                                                                          '/arms/' +
                                                                                          i4,
                                                                                        schemaPath:
                                                                                          '#/properties/districts/items/properties/junctions/items/properties/arms/items/required',
                                                                                        keyword:
                                                                                          'required',
                                                                                        params: {
                                                                                          missingProperty:
                                                                                            missing8,
                                                                                        },
                                                                                        message:
                                                                                          "must have required property '" +
                                                                                          missing8 +
                                                                                          "'",
                                                                                      },
                                                                                    ];
                                                                                  return false;
                                                                                } else {
                                                                                  const _errs85 =
                                                                                    errors;
                                                                                  for (const key6 in data39) {
                                                                                    if (!(
                                                                                      key6 ===
                                                                                        'id' ||
                                                                                      key6 ===
                                                                                        'road' ||
                                                                                      key6 ===
                                                                                        'crossing' ||
                                                                                      key6 ===
                                                                                        'stopLine'
                                                                                    )) {
                                                                                      validate20.errors =
                                                                                        [
                                                                                          {
                                                                                            instancePath:
                                                                                              instancePath +
                                                                                              '/districts/' +
                                                                                              i0 +
                                                                                              '/junctions/' +
                                                                                              i3 +
                                                                                              '/arms/' +
                                                                                              i4,
                                                                                            schemaPath:
                                                                                              '#/properties/districts/items/properties/junctions/items/properties/arms/items/additionalProperties',
                                                                                            keyword:
                                                                                              'additionalProperties',
                                                                                            params:
                                                                                              {
                                                                                                additionalProperty:
                                                                                                  key6,
                                                                                              },
                                                                                            message:
                                                                                              'must NOT have additional properties',
                                                                                          },
                                                                                        ];
                                                                                      return false;
                                                                                      break;
                                                                                    }
                                                                                  }
                                                                                  if (
                                                                                    _errs85 ===
                                                                                    errors
                                                                                  ) {
                                                                                    if (
                                                                                      data39.id !==
                                                                                      undefined
                                                                                    ) {
                                                                                      let data40 =
                                                                                        data39.id;
                                                                                      const _errs86 =
                                                                                        errors;
                                                                                      if (!(
                                                                                        data40 ===
                                                                                          'north' ||
                                                                                        data40 ===
                                                                                          'east' ||
                                                                                        data40 ===
                                                                                          'south' ||
                                                                                        data40 ===
                                                                                          'west'
                                                                                      )) {
                                                                                        validate20.errors =
                                                                                          [
                                                                                            {
                                                                                              instancePath:
                                                                                                instancePath +
                                                                                                '/districts/' +
                                                                                                i0 +
                                                                                                '/junctions/' +
                                                                                                i3 +
                                                                                                '/arms/' +
                                                                                                i4 +
                                                                                                '/id',
                                                                                              schemaPath:
                                                                                                '#/properties/districts/items/properties/junctions/items/properties/arms/items/properties/id/enum',
                                                                                              keyword:
                                                                                                'enum',
                                                                                              params:
                                                                                                {
                                                                                                  allowedValues:
                                                                                                    schema31
                                                                                                      .properties
                                                                                                      .districts
                                                                                                      .items
                                                                                                      .properties
                                                                                                      .junctions
                                                                                                      .items
                                                                                                      .properties
                                                                                                      .arms
                                                                                                      .items
                                                                                                      .properties
                                                                                                      .id
                                                                                                      .enum,
                                                                                                },
                                                                                              message:
                                                                                                'must be equal to one of the allowed values',
                                                                                            },
                                                                                          ];
                                                                                        return false;
                                                                                      }
                                                                                      var valid18 =
                                                                                        _errs86 ===
                                                                                        errors;
                                                                                    } else {
                                                                                      var valid18 = true;
                                                                                    }
                                                                                    if (valid18) {
                                                                                      if (
                                                                                        data39.road !==
                                                                                        undefined
                                                                                      ) {
                                                                                        let data41 =
                                                                                          data39.road;
                                                                                        const _errs87 =
                                                                                          errors;
                                                                                        if (
                                                                                          errors ===
                                                                                          _errs87
                                                                                        ) {
                                                                                          if (
                                                                                            typeof data41 ===
                                                                                            'string'
                                                                                          ) {
                                                                                            if (
                                                                                              func1(
                                                                                                data41,
                                                                                              ) < 1
                                                                                            ) {
                                                                                              validate20.errors =
                                                                                                [
                                                                                                  {
                                                                                                    instancePath:
                                                                                                      instancePath +
                                                                                                      '/districts/' +
                                                                                                      i0 +
                                                                                                      '/junctions/' +
                                                                                                      i3 +
                                                                                                      '/arms/' +
                                                                                                      i4 +
                                                                                                      '/road',
                                                                                                    schemaPath:
                                                                                                      '#/properties/districts/items/properties/junctions/items/properties/arms/items/properties/road/minLength',
                                                                                                    keyword:
                                                                                                      'minLength',
                                                                                                    params:
                                                                                                      {
                                                                                                        limit: 1,
                                                                                                      },
                                                                                                    message:
                                                                                                      'must NOT have fewer than 1 characters',
                                                                                                  },
                                                                                                ];
                                                                                              return false;
                                                                                            }
                                                                                          } else {
                                                                                            validate20.errors =
                                                                                              [
                                                                                                {
                                                                                                  instancePath:
                                                                                                    instancePath +
                                                                                                    '/districts/' +
                                                                                                    i0 +
                                                                                                    '/junctions/' +
                                                                                                    i3 +
                                                                                                    '/arms/' +
                                                                                                    i4 +
                                                                                                    '/road',
                                                                                                  schemaPath:
                                                                                                    '#/properties/districts/items/properties/junctions/items/properties/arms/items/properties/road/type',
                                                                                                  keyword:
                                                                                                    'type',
                                                                                                  params:
                                                                                                    {
                                                                                                      type: 'string',
                                                                                                    },
                                                                                                  message:
                                                                                                    'must be string',
                                                                                                },
                                                                                              ];
                                                                                            return false;
                                                                                          }
                                                                                        }
                                                                                        var valid18 =
                                                                                          _errs87 ===
                                                                                          errors;
                                                                                      } else {
                                                                                        var valid18 = true;
                                                                                      }
                                                                                      if (valid18) {
                                                                                        if (
                                                                                          data39.crossing !==
                                                                                          undefined
                                                                                        ) {
                                                                                          const _errs89 =
                                                                                            errors;
                                                                                          if (
                                                                                            typeof data39.crossing !==
                                                                                            'boolean'
                                                                                          ) {
                                                                                            validate20.errors =
                                                                                              [
                                                                                                {
                                                                                                  instancePath:
                                                                                                    instancePath +
                                                                                                    '/districts/' +
                                                                                                    i0 +
                                                                                                    '/junctions/' +
                                                                                                    i3 +
                                                                                                    '/arms/' +
                                                                                                    i4 +
                                                                                                    '/crossing',
                                                                                                  schemaPath:
                                                                                                    '#/properties/districts/items/properties/junctions/items/properties/arms/items/properties/crossing/type',
                                                                                                  keyword:
                                                                                                    'type',
                                                                                                  params:
                                                                                                    {
                                                                                                      type: 'boolean',
                                                                                                    },
                                                                                                  message:
                                                                                                    'must be boolean',
                                                                                                },
                                                                                              ];
                                                                                            return false;
                                                                                          }
                                                                                          var valid18 =
                                                                                            _errs89 ===
                                                                                            errors;
                                                                                        } else {
                                                                                          var valid18 = true;
                                                                                        }
                                                                                        if (
                                                                                          valid18
                                                                                        ) {
                                                                                          if (
                                                                                            data39.stopLine !==
                                                                                            undefined
                                                                                          ) {
                                                                                            let data43 =
                                                                                              data39.stopLine;
                                                                                            const _errs91 =
                                                                                              errors;
                                                                                            if (
                                                                                              errors ===
                                                                                              _errs91
                                                                                            ) {
                                                                                              if (
                                                                                                typeof data43 ==
                                                                                                  'number' &&
                                                                                                isFinite(
                                                                                                  data43,
                                                                                                )
                                                                                              ) {
                                                                                                if (
                                                                                                  data43 <
                                                                                                    0 ||
                                                                                                  isNaN(
                                                                                                    data43,
                                                                                                  )
                                                                                                ) {
                                                                                                  validate20.errors =
                                                                                                    [
                                                                                                      {
                                                                                                        instancePath:
                                                                                                          instancePath +
                                                                                                          '/districts/' +
                                                                                                          i0 +
                                                                                                          '/junctions/' +
                                                                                                          i3 +
                                                                                                          '/arms/' +
                                                                                                          i4 +
                                                                                                          '/stopLine',
                                                                                                        schemaPath:
                                                                                                          '#/properties/districts/items/properties/junctions/items/properties/arms/items/properties/stopLine/minimum',
                                                                                                        keyword:
                                                                                                          'minimum',
                                                                                                        params:
                                                                                                          {
                                                                                                            comparison:
                                                                                                              '>=',
                                                                                                            limit: 0,
                                                                                                          },
                                                                                                        message:
                                                                                                          'must be >= 0',
                                                                                                      },
                                                                                                    ];
                                                                                                  return false;
                                                                                                }
                                                                                              } else {
                                                                                                validate20.errors =
                                                                                                  [
                                                                                                    {
                                                                                                      instancePath:
                                                                                                        instancePath +
                                                                                                        '/districts/' +
                                                                                                        i0 +
                                                                                                        '/junctions/' +
                                                                                                        i3 +
                                                                                                        '/arms/' +
                                                                                                        i4 +
                                                                                                        '/stopLine',
                                                                                                      schemaPath:
                                                                                                        '#/properties/districts/items/properties/junctions/items/properties/arms/items/properties/stopLine/type',
                                                                                                      keyword:
                                                                                                        'type',
                                                                                                      params:
                                                                                                        {
                                                                                                          type: 'number',
                                                                                                        },
                                                                                                      message:
                                                                                                        'must be number',
                                                                                                    },
                                                                                                  ];
                                                                                                return false;
                                                                                              }
                                                                                            }
                                                                                            var valid18 =
                                                                                              _errs91 ===
                                                                                              errors;
                                                                                          } else {
                                                                                            var valid18 = true;
                                                                                          }
                                                                                        }
                                                                                      }
                                                                                    }
                                                                                  }
                                                                                }
                                                                              } else {
                                                                                validate20.errors =
                                                                                  [
                                                                                    {
                                                                                      instancePath:
                                                                                        instancePath +
                                                                                        '/districts/' +
                                                                                        i0 +
                                                                                        '/junctions/' +
                                                                                        i3 +
                                                                                        '/arms/' +
                                                                                        i4,
                                                                                      schemaPath:
                                                                                        '#/properties/districts/items/properties/junctions/items/properties/arms/items/type',
                                                                                      keyword:
                                                                                        'type',
                                                                                      params: {
                                                                                        type: 'object',
                                                                                      },
                                                                                      message:
                                                                                        'must be object',
                                                                                    },
                                                                                  ];
                                                                                return false;
                                                                              }
                                                                            }
                                                                            var valid17 =
                                                                              _errs83 === errors;
                                                                            if (!valid17) {
                                                                              break;
                                                                            }
                                                                          }
                                                                        }
                                                                      }
                                                                    } else {
                                                                      validate20.errors = [
                                                                        {
                                                                          instancePath:
                                                                            instancePath +
                                                                            '/districts/' +
                                                                            i0 +
                                                                            '/junctions/' +
                                                                            i3 +
                                                                            '/arms',
                                                                          schemaPath:
                                                                            '#/properties/districts/items/properties/junctions/items/properties/arms/type',
                                                                          keyword: 'type',
                                                                          params: { type: 'array' },
                                                                          message: 'must be array',
                                                                        },
                                                                      ];
                                                                      return false;
                                                                    }
                                                                  }
                                                                  var valid15 = _errs81 === errors;
                                                                } else {
                                                                  var valid15 = true;
                                                                }
                                                                if (valid15) {
                                                                  if (data32.signal !== undefined) {
                                                                    let data44 = data32.signal;
                                                                    const _errs93 = errors;
                                                                    const _errs94 = errors;
                                                                    let valid19 = false;
                                                                    const _errs95 = errors;
                                                                    if (errors === _errs95) {
                                                                      if (
                                                                        data44 &&
                                                                        typeof data44 == 'object' &&
                                                                        !Array.isArray(data44)
                                                                      ) {
                                                                        let missing9;
                                                                        if (
                                                                          (data44.order ===
                                                                            undefined &&
                                                                            (missing9 = 'order')) ||
                                                                          (data44.green ===
                                                                            undefined &&
                                                                            (missing9 = 'green')) ||
                                                                          (data44.yellow ===
                                                                            undefined &&
                                                                            (missing9 =
                                                                              'yellow')) ||
                                                                          (data44.allRed ===
                                                                            undefined &&
                                                                            (missing9 =
                                                                              'allRed')) ||
                                                                          (data44.offset ===
                                                                            undefined &&
                                                                            (missing9 = 'offset'))
                                                                        ) {
                                                                          const err3 = {
                                                                            instancePath:
                                                                              instancePath +
                                                                              '/districts/' +
                                                                              i0 +
                                                                              '/junctions/' +
                                                                              i3 +
                                                                              '/signal',
                                                                            schemaPath:
                                                                              '#/properties/districts/items/properties/junctions/items/properties/signal/anyOf/0/required',
                                                                            keyword: 'required',
                                                                            params: {
                                                                              missingProperty:
                                                                                missing9,
                                                                            },
                                                                            message:
                                                                              "must have required property '" +
                                                                              missing9 +
                                                                              "'",
                                                                          };
                                                                          if (vErrors === null) {
                                                                            vErrors = [err3];
                                                                          } else {
                                                                            vErrors.push(err3);
                                                                          }
                                                                          errors++;
                                                                        } else {
                                                                          const _errs97 = errors;
                                                                          for (const key7 in data44) {
                                                                            if (!(
                                                                              key7 === 'order' ||
                                                                              key7 === 'green' ||
                                                                              key7 === 'yellow' ||
                                                                              key7 === 'allRed' ||
                                                                              key7 === 'offset'
                                                                            )) {
                                                                              const err4 = {
                                                                                instancePath:
                                                                                  instancePath +
                                                                                  '/districts/' +
                                                                                  i0 +
                                                                                  '/junctions/' +
                                                                                  i3 +
                                                                                  '/signal',
                                                                                schemaPath:
                                                                                  '#/properties/districts/items/properties/junctions/items/properties/signal/anyOf/0/additionalProperties',
                                                                                keyword:
                                                                                  'additionalProperties',
                                                                                params: {
                                                                                  additionalProperty:
                                                                                    key7,
                                                                                },
                                                                                message:
                                                                                  'must NOT have additional properties',
                                                                              };
                                                                              if (
                                                                                vErrors === null
                                                                              ) {
                                                                                vErrors = [err4];
                                                                              } else {
                                                                                vErrors.push(err4);
                                                                              }
                                                                              errors++;
                                                                              break;
                                                                            }
                                                                          }
                                                                          if (_errs97 === errors) {
                                                                            if (
                                                                              data44.order !==
                                                                              undefined
                                                                            ) {
                                                                              let data45 =
                                                                                data44.order;
                                                                              const _errs98 =
                                                                                errors;
                                                                              if (
                                                                                errors === _errs98
                                                                              ) {
                                                                                if (
                                                                                  Array.isArray(
                                                                                    data45,
                                                                                  )
                                                                                ) {
                                                                                  if (
                                                                                    data45.length <
                                                                                    1
                                                                                  ) {
                                                                                    const err5 = {
                                                                                      instancePath:
                                                                                        instancePath +
                                                                                        '/districts/' +
                                                                                        i0 +
                                                                                        '/junctions/' +
                                                                                        i3 +
                                                                                        '/signal/order',
                                                                                      schemaPath:
                                                                                        '#/properties/districts/items/properties/junctions/items/properties/signal/anyOf/0/properties/order/minItems',
                                                                                      keyword:
                                                                                        'minItems',
                                                                                      params: {
                                                                                        limit: 1,
                                                                                      },
                                                                                      message:
                                                                                        'must NOT have fewer than 1 items',
                                                                                    };
                                                                                    if (
                                                                                      vErrors ===
                                                                                      null
                                                                                    ) {
                                                                                      vErrors = [
                                                                                        err5,
                                                                                      ];
                                                                                    } else {
                                                                                      vErrors.push(
                                                                                        err5,
                                                                                      );
                                                                                    }
                                                                                    errors++;
                                                                                  } else {
                                                                                    var valid21 = true;
                                                                                    const len15 =
                                                                                      data45.length;
                                                                                    for (
                                                                                      let i5 = 0;
                                                                                      i5 < len15;
                                                                                      i5++
                                                                                    ) {
                                                                                      let data46 =
                                                                                        data45[i5];
                                                                                      const _errs100 =
                                                                                        errors;
                                                                                      if (!(
                                                                                        data46 ===
                                                                                          'north' ||
                                                                                        data46 ===
                                                                                          'east' ||
                                                                                        data46 ===
                                                                                          'south' ||
                                                                                        data46 ===
                                                                                          'west'
                                                                                      )) {
                                                                                        const err6 =
                                                                                          {
                                                                                            instancePath:
                                                                                              instancePath +
                                                                                              '/districts/' +
                                                                                              i0 +
                                                                                              '/junctions/' +
                                                                                              i3 +
                                                                                              '/signal/order/' +
                                                                                              i5,
                                                                                            schemaPath:
                                                                                              '#/properties/districts/items/properties/junctions/items/properties/signal/anyOf/0/properties/order/items/enum',
                                                                                            keyword:
                                                                                              'enum',
                                                                                            params:
                                                                                              {
                                                                                                allowedValues:
                                                                                                  schema31
                                                                                                    .properties
                                                                                                    .districts
                                                                                                    .items
                                                                                                    .properties
                                                                                                    .junctions
                                                                                                    .items
                                                                                                    .properties
                                                                                                    .signal
                                                                                                    .anyOf[0]
                                                                                                    .properties
                                                                                                    .order
                                                                                                    .items
                                                                                                    .enum,
                                                                                              },
                                                                                            message:
                                                                                              'must be equal to one of the allowed values',
                                                                                          };
                                                                                        if (
                                                                                          vErrors ===
                                                                                          null
                                                                                        ) {
                                                                                          vErrors =
                                                                                            [err6];
                                                                                        } else {
                                                                                          vErrors.push(
                                                                                            err6,
                                                                                          );
                                                                                        }
                                                                                        errors++;
                                                                                      }
                                                                                      var valid21 =
                                                                                        _errs100 ===
                                                                                        errors;
                                                                                      if (
                                                                                        !valid21
                                                                                      ) {
                                                                                        break;
                                                                                      }
                                                                                    }
                                                                                    if (valid21) {
                                                                                      let i6 =
                                                                                        data45.length;
                                                                                      let j0;
                                                                                      if (i6 > 1) {
                                                                                        outer0: for (
                                                                                          ;
                                                                                          i6--;
                                                                                        ) {
                                                                                          for (
                                                                                            j0 = i6;
                                                                                            j0--;
                                                                                          ) {
                                                                                            if (
                                                                                              func0(
                                                                                                data45[
                                                                                                  i6
                                                                                                ],
                                                                                                data45[
                                                                                                  j0
                                                                                                ],
                                                                                              )
                                                                                            ) {
                                                                                              const err7 =
                                                                                                {
                                                                                                  instancePath:
                                                                                                    instancePath +
                                                                                                    '/districts/' +
                                                                                                    i0 +
                                                                                                    '/junctions/' +
                                                                                                    i3 +
                                                                                                    '/signal/order',
                                                                                                  schemaPath:
                                                                                                    '#/properties/districts/items/properties/junctions/items/properties/signal/anyOf/0/properties/order/uniqueItems',
                                                                                                  keyword:
                                                                                                    'uniqueItems',
                                                                                                  params:
                                                                                                    {
                                                                                                      i: i6,
                                                                                                      j: j0,
                                                                                                    },
                                                                                                  message:
                                                                                                    'must NOT have duplicate items (items ## ' +
                                                                                                    j0 +
                                                                                                    ' and ' +
                                                                                                    i6 +
                                                                                                    ' are identical)',
                                                                                                };
                                                                                              if (
                                                                                                vErrors ===
                                                                                                null
                                                                                              ) {
                                                                                                vErrors =
                                                                                                  [
                                                                                                    err7,
                                                                                                  ];
                                                                                              } else {
                                                                                                vErrors.push(
                                                                                                  err7,
                                                                                                );
                                                                                              }
                                                                                              errors++;
                                                                                              break outer0;
                                                                                            }
                                                                                          }
                                                                                        }
                                                                                      }
                                                                                    }
                                                                                  }
                                                                                } else {
                                                                                  const err8 = {
                                                                                    instancePath:
                                                                                      instancePath +
                                                                                      '/districts/' +
                                                                                      i0 +
                                                                                      '/junctions/' +
                                                                                      i3 +
                                                                                      '/signal/order',
                                                                                    schemaPath:
                                                                                      '#/properties/districts/items/properties/junctions/items/properties/signal/anyOf/0/properties/order/type',
                                                                                    keyword: 'type',
                                                                                    params: {
                                                                                      type: 'array',
                                                                                    },
                                                                                    message:
                                                                                      'must be array',
                                                                                  };
                                                                                  if (
                                                                                    vErrors === null
                                                                                  ) {
                                                                                    vErrors = [
                                                                                      err8,
                                                                                    ];
                                                                                  } else {
                                                                                    vErrors.push(
                                                                                      err8,
                                                                                    );
                                                                                  }
                                                                                  errors++;
                                                                                }
                                                                              }
                                                                              var valid20 =
                                                                                _errs98 === errors;
                                                                            } else {
                                                                              var valid20 = true;
                                                                            }
                                                                            if (valid20) {
                                                                              if (
                                                                                data44.green !==
                                                                                undefined
                                                                              ) {
                                                                                let data47 =
                                                                                  data44.green;
                                                                                const _errs101 =
                                                                                  errors;
                                                                                if (
                                                                                  errors ===
                                                                                  _errs101
                                                                                ) {
                                                                                  if (
                                                                                    typeof data47 ==
                                                                                      'number' &&
                                                                                    isFinite(data47)
                                                                                  ) {
                                                                                    if (
                                                                                      data47 <= 0 ||
                                                                                      isNaN(data47)
                                                                                    ) {
                                                                                      const err9 = {
                                                                                        instancePath:
                                                                                          instancePath +
                                                                                          '/districts/' +
                                                                                          i0 +
                                                                                          '/junctions/' +
                                                                                          i3 +
                                                                                          '/signal/green',
                                                                                        schemaPath:
                                                                                          '#/properties/districts/items/properties/junctions/items/properties/signal/anyOf/0/properties/green/exclusiveMinimum',
                                                                                        keyword:
                                                                                          'exclusiveMinimum',
                                                                                        params: {
                                                                                          comparison:
                                                                                            '>',
                                                                                          limit: 0,
                                                                                        },
                                                                                        message:
                                                                                          'must be > 0',
                                                                                      };
                                                                                      if (
                                                                                        vErrors ===
                                                                                        null
                                                                                      ) {
                                                                                        vErrors = [
                                                                                          err9,
                                                                                        ];
                                                                                      } else {
                                                                                        vErrors.push(
                                                                                          err9,
                                                                                        );
                                                                                      }
                                                                                      errors++;
                                                                                    }
                                                                                  } else {
                                                                                    const err10 = {
                                                                                      instancePath:
                                                                                        instancePath +
                                                                                        '/districts/' +
                                                                                        i0 +
                                                                                        '/junctions/' +
                                                                                        i3 +
                                                                                        '/signal/green',
                                                                                      schemaPath:
                                                                                        '#/properties/districts/items/properties/junctions/items/properties/signal/anyOf/0/properties/green/type',
                                                                                      keyword:
                                                                                        'type',
                                                                                      params: {
                                                                                        type: 'number',
                                                                                      },
                                                                                      message:
                                                                                        'must be number',
                                                                                    };
                                                                                    if (
                                                                                      vErrors ===
                                                                                      null
                                                                                    ) {
                                                                                      vErrors = [
                                                                                        err10,
                                                                                      ];
                                                                                    } else {
                                                                                      vErrors.push(
                                                                                        err10,
                                                                                      );
                                                                                    }
                                                                                    errors++;
                                                                                  }
                                                                                }
                                                                                var valid20 =
                                                                                  _errs101 ===
                                                                                  errors;
                                                                              } else {
                                                                                var valid20 = true;
                                                                              }
                                                                              if (valid20) {
                                                                                if (
                                                                                  data44.yellow !==
                                                                                  undefined
                                                                                ) {
                                                                                  let data48 =
                                                                                    data44.yellow;
                                                                                  const _errs103 =
                                                                                    errors;
                                                                                  if (
                                                                                    errors ===
                                                                                    _errs103
                                                                                  ) {
                                                                                    if (
                                                                                      typeof data48 ==
                                                                                        'number' &&
                                                                                      isFinite(
                                                                                        data48,
                                                                                      )
                                                                                    ) {
                                                                                      if (
                                                                                        data48 <=
                                                                                          0 ||
                                                                                        isNaN(
                                                                                          data48,
                                                                                        )
                                                                                      ) {
                                                                                        const err11 =
                                                                                          {
                                                                                            instancePath:
                                                                                              instancePath +
                                                                                              '/districts/' +
                                                                                              i0 +
                                                                                              '/junctions/' +
                                                                                              i3 +
                                                                                              '/signal/yellow',
                                                                                            schemaPath:
                                                                                              '#/properties/districts/items/properties/junctions/items/properties/signal/anyOf/0/properties/yellow/exclusiveMinimum',
                                                                                            keyword:
                                                                                              'exclusiveMinimum',
                                                                                            params:
                                                                                              {
                                                                                                comparison:
                                                                                                  '>',
                                                                                                limit: 0,
                                                                                              },
                                                                                            message:
                                                                                              'must be > 0',
                                                                                          };
                                                                                        if (
                                                                                          vErrors ===
                                                                                          null
                                                                                        ) {
                                                                                          vErrors =
                                                                                            [err11];
                                                                                        } else {
                                                                                          vErrors.push(
                                                                                            err11,
                                                                                          );
                                                                                        }
                                                                                        errors++;
                                                                                      }
                                                                                    } else {
                                                                                      const err12 =
                                                                                        {
                                                                                          instancePath:
                                                                                            instancePath +
                                                                                            '/districts/' +
                                                                                            i0 +
                                                                                            '/junctions/' +
                                                                                            i3 +
                                                                                            '/signal/yellow',
                                                                                          schemaPath:
                                                                                            '#/properties/districts/items/properties/junctions/items/properties/signal/anyOf/0/properties/yellow/type',
                                                                                          keyword:
                                                                                            'type',
                                                                                          params: {
                                                                                            type: 'number',
                                                                                          },
                                                                                          message:
                                                                                            'must be number',
                                                                                        };
                                                                                      if (
                                                                                        vErrors ===
                                                                                        null
                                                                                      ) {
                                                                                        vErrors = [
                                                                                          err12,
                                                                                        ];
                                                                                      } else {
                                                                                        vErrors.push(
                                                                                          err12,
                                                                                        );
                                                                                      }
                                                                                      errors++;
                                                                                    }
                                                                                  }
                                                                                  var valid20 =
                                                                                    _errs103 ===
                                                                                    errors;
                                                                                } else {
                                                                                  var valid20 = true;
                                                                                }
                                                                                if (valid20) {
                                                                                  if (
                                                                                    data44.allRed !==
                                                                                    undefined
                                                                                  ) {
                                                                                    let data49 =
                                                                                      data44.allRed;
                                                                                    const _errs105 =
                                                                                      errors;
                                                                                    if (
                                                                                      errors ===
                                                                                      _errs105
                                                                                    ) {
                                                                                      if (
                                                                                        typeof data49 ==
                                                                                          'number' &&
                                                                                        isFinite(
                                                                                          data49,
                                                                                        )
                                                                                      ) {
                                                                                        if (
                                                                                          data49 <=
                                                                                            0 ||
                                                                                          isNaN(
                                                                                            data49,
                                                                                          )
                                                                                        ) {
                                                                                          const err13 =
                                                                                            {
                                                                                              instancePath:
                                                                                                instancePath +
                                                                                                '/districts/' +
                                                                                                i0 +
                                                                                                '/junctions/' +
                                                                                                i3 +
                                                                                                '/signal/allRed',
                                                                                              schemaPath:
                                                                                                '#/properties/districts/items/properties/junctions/items/properties/signal/anyOf/0/properties/allRed/exclusiveMinimum',
                                                                                              keyword:
                                                                                                'exclusiveMinimum',
                                                                                              params:
                                                                                                {
                                                                                                  comparison:
                                                                                                    '>',
                                                                                                  limit: 0,
                                                                                                },
                                                                                              message:
                                                                                                'must be > 0',
                                                                                            };
                                                                                          if (
                                                                                            vErrors ===
                                                                                            null
                                                                                          ) {
                                                                                            vErrors =
                                                                                              [
                                                                                                err13,
                                                                                              ];
                                                                                          } else {
                                                                                            vErrors.push(
                                                                                              err13,
                                                                                            );
                                                                                          }
                                                                                          errors++;
                                                                                        }
                                                                                      } else {
                                                                                        const err14 =
                                                                                          {
                                                                                            instancePath:
                                                                                              instancePath +
                                                                                              '/districts/' +
                                                                                              i0 +
                                                                                              '/junctions/' +
                                                                                              i3 +
                                                                                              '/signal/allRed',
                                                                                            schemaPath:
                                                                                              '#/properties/districts/items/properties/junctions/items/properties/signal/anyOf/0/properties/allRed/type',
                                                                                            keyword:
                                                                                              'type',
                                                                                            params:
                                                                                              {
                                                                                                type: 'number',
                                                                                              },
                                                                                            message:
                                                                                              'must be number',
                                                                                          };
                                                                                        if (
                                                                                          vErrors ===
                                                                                          null
                                                                                        ) {
                                                                                          vErrors =
                                                                                            [err14];
                                                                                        } else {
                                                                                          vErrors.push(
                                                                                            err14,
                                                                                          );
                                                                                        }
                                                                                        errors++;
                                                                                      }
                                                                                    }
                                                                                    var valid20 =
                                                                                      _errs105 ===
                                                                                      errors;
                                                                                  } else {
                                                                                    var valid20 = true;
                                                                                  }
                                                                                  if (valid20) {
                                                                                    if (
                                                                                      data44.offset !==
                                                                                      undefined
                                                                                    ) {
                                                                                      let data50 =
                                                                                        data44.offset;
                                                                                      const _errs107 =
                                                                                        errors;
                                                                                      if (!(
                                                                                        typeof data50 ==
                                                                                          'number' &&
                                                                                        isFinite(
                                                                                          data50,
                                                                                        )
                                                                                      )) {
                                                                                        const err15 =
                                                                                          {
                                                                                            instancePath:
                                                                                              instancePath +
                                                                                              '/districts/' +
                                                                                              i0 +
                                                                                              '/junctions/' +
                                                                                              i3 +
                                                                                              '/signal/offset',
                                                                                            schemaPath:
                                                                                              '#/properties/districts/items/properties/junctions/items/properties/signal/anyOf/0/properties/offset/type',
                                                                                            keyword:
                                                                                              'type',
                                                                                            params:
                                                                                              {
                                                                                                type: 'number',
                                                                                              },
                                                                                            message:
                                                                                              'must be number',
                                                                                          };
                                                                                        if (
                                                                                          vErrors ===
                                                                                          null
                                                                                        ) {
                                                                                          vErrors =
                                                                                            [err15];
                                                                                        } else {
                                                                                          vErrors.push(
                                                                                            err15,
                                                                                          );
                                                                                        }
                                                                                        errors++;
                                                                                      }
                                                                                      var valid20 =
                                                                                        _errs107 ===
                                                                                        errors;
                                                                                    } else {
                                                                                      var valid20 = true;
                                                                                    }
                                                                                  }
                                                                                }
                                                                              }
                                                                            }
                                                                          }
                                                                        }
                                                                      } else {
                                                                        const err16 = {
                                                                          instancePath:
                                                                            instancePath +
                                                                            '/districts/' +
                                                                            i0 +
                                                                            '/junctions/' +
                                                                            i3 +
                                                                            '/signal',
                                                                          schemaPath:
                                                                            '#/properties/districts/items/properties/junctions/items/properties/signal/anyOf/0/type',
                                                                          keyword: 'type',
                                                                          params: {
                                                                            type: 'object',
                                                                          },
                                                                          message: 'must be object',
                                                                        };
                                                                        if (vErrors === null) {
                                                                          vErrors = [err16];
                                                                        } else {
                                                                          vErrors.push(err16);
                                                                        }
                                                                        errors++;
                                                                      }
                                                                    }
                                                                    var _valid1 =
                                                                      _errs95 === errors;
                                                                    valid19 = valid19 || _valid1;
                                                                    const _errs109 = errors;
                                                                    if (data44 !== null) {
                                                                      const err17 = {
                                                                        instancePath:
                                                                          instancePath +
                                                                          '/districts/' +
                                                                          i0 +
                                                                          '/junctions/' +
                                                                          i3 +
                                                                          '/signal',
                                                                        schemaPath:
                                                                          '#/properties/districts/items/properties/junctions/items/properties/signal/anyOf/1/type',
                                                                        keyword: 'type',
                                                                        params: { type: 'null' },
                                                                        message: 'must be null',
                                                                      };
                                                                      if (vErrors === null) {
                                                                        vErrors = [err17];
                                                                      } else {
                                                                        vErrors.push(err17);
                                                                      }
                                                                      errors++;
                                                                    }
                                                                    var _valid1 =
                                                                      _errs109 === errors;
                                                                    valid19 = valid19 || _valid1;
                                                                    if (!valid19) {
                                                                      const err18 = {
                                                                        instancePath:
                                                                          instancePath +
                                                                          '/districts/' +
                                                                          i0 +
                                                                          '/junctions/' +
                                                                          i3 +
                                                                          '/signal',
                                                                        schemaPath:
                                                                          '#/properties/districts/items/properties/junctions/items/properties/signal/anyOf',
                                                                        keyword: 'anyOf',
                                                                        params: {},
                                                                        message:
                                                                          'must match a schema in anyOf',
                                                                      };
                                                                      if (vErrors === null) {
                                                                        vErrors = [err18];
                                                                      } else {
                                                                        vErrors.push(err18);
                                                                      }
                                                                      errors++;
                                                                      validate20.errors = vErrors;
                                                                      return false;
                                                                    } else {
                                                                      errors = _errs94;
                                                                      if (vErrors !== null) {
                                                                        if (_errs94) {
                                                                          vErrors.length = _errs94;
                                                                        } else {
                                                                          vErrors = null;
                                                                        }
                                                                      }
                                                                    }
                                                                    var valid15 =
                                                                      _errs93 === errors;
                                                                  } else {
                                                                    var valid15 = true;
                                                                  }
                                                                }
                                                              }
                                                            }
                                                          }
                                                        }
                                                      }
                                                    } else {
                                                      validate20.errors = [
                                                        {
                                                          instancePath:
                                                            instancePath +
                                                            '/districts/' +
                                                            i0 +
                                                            '/junctions/' +
                                                            i3,
                                                          schemaPath:
                                                            '#/properties/districts/items/properties/junctions/items/type',
                                                          keyword: 'type',
                                                          params: { type: 'object' },
                                                          message: 'must be object',
                                                        },
                                                      ];
                                                      return false;
                                                    }
                                                  }
                                                  var valid14 = _errs69 === errors;
                                                  if (!valid14) {
                                                    break;
                                                  }
                                                }
                                              } else {
                                                validate20.errors = [
                                                  {
                                                    instancePath:
                                                      instancePath +
                                                      '/districts/' +
                                                      i0 +
                                                      '/junctions',
                                                    schemaPath:
                                                      '#/properties/districts/items/properties/junctions/type',
                                                    keyword: 'type',
                                                    params: { type: 'array' },
                                                    message: 'must be array',
                                                  },
                                                ];
                                                return false;
                                              }
                                            }
                                            var valid2 = _errs67 === errors;
                                          } else {
                                            var valid2 = true;
                                          }
                                          if (valid2) {
                                            if (data4.lots !== undefined) {
                                              let data51 = data4.lots;
                                              const _errs111 = errors;
                                              if (errors === _errs111) {
                                                if (Array.isArray(data51)) {
                                                  var valid23 = true;
                                                  const len16 = data51.length;
                                                  for (let i7 = 0; i7 < len16; i7++) {
                                                    let data52 = data51[i7];
                                                    const _errs113 = errors;
                                                    if (errors === _errs113) {
                                                      if (
                                                        data52 &&
                                                        typeof data52 == 'object' &&
                                                        !Array.isArray(data52)
                                                      ) {
                                                        let missing10;
                                                        if (
                                                          (data52.id === undefined &&
                                                            (missing10 = 'id')) ||
                                                          (data52.at === undefined &&
                                                            (missing10 = 'at')) ||
                                                          (data52.size === undefined &&
                                                            (missing10 = 'size')) ||
                                                          (data52.kind === undefined &&
                                                            (missing10 = 'kind')) ||
                                                          (data52.facing === undefined &&
                                                            (missing10 = 'facing')) ||
                                                          (data52.components === undefined &&
                                                            (missing10 = 'components'))
                                                        ) {
                                                          validate20.errors = [
                                                            {
                                                              instancePath:
                                                                instancePath +
                                                                '/districts/' +
                                                                i0 +
                                                                '/lots/' +
                                                                i7,
                                                              schemaPath:
                                                                '#/properties/districts/items/properties/lots/items/required',
                                                              keyword: 'required',
                                                              params: {
                                                                missingProperty: missing10,
                                                              },
                                                              message:
                                                                "must have required property '" +
                                                                missing10 +
                                                                "'",
                                                            },
                                                          ];
                                                          return false;
                                                        } else {
                                                          const _errs115 = errors;
                                                          for (const key8 in data52) {
                                                            if (!(
                                                              key8 === 'id' ||
                                                              key8 === 'at' ||
                                                              key8 === 'size' ||
                                                              key8 === 'kind' ||
                                                              key8 === 'facing' ||
                                                              key8 === 'shop' ||
                                                              key8 === 'components'
                                                            )) {
                                                              validate20.errors = [
                                                                {
                                                                  instancePath:
                                                                    instancePath +
                                                                    '/districts/' +
                                                                    i0 +
                                                                    '/lots/' +
                                                                    i7,
                                                                  schemaPath:
                                                                    '#/properties/districts/items/properties/lots/items/additionalProperties',
                                                                  keyword: 'additionalProperties',
                                                                  params: {
                                                                    additionalProperty: key8,
                                                                  },
                                                                  message:
                                                                    'must NOT have additional properties',
                                                                },
                                                              ];
                                                              return false;
                                                              break;
                                                            }
                                                          }
                                                          if (_errs115 === errors) {
                                                            if (data52.id !== undefined) {
                                                              let data53 = data52.id;
                                                              const _errs116 = errors;
                                                              if (errors === _errs116) {
                                                                if (typeof data53 === 'string') {
                                                                  if (func1(data53) < 1) {
                                                                    validate20.errors = [
                                                                      {
                                                                        instancePath:
                                                                          instancePath +
                                                                          '/districts/' +
                                                                          i0 +
                                                                          '/lots/' +
                                                                          i7 +
                                                                          '/id',
                                                                        schemaPath:
                                                                          '#/properties/districts/items/properties/lots/items/properties/id/minLength',
                                                                        keyword: 'minLength',
                                                                        params: { limit: 1 },
                                                                        message:
                                                                          'must NOT have fewer than 1 characters',
                                                                      },
                                                                    ];
                                                                    return false;
                                                                  }
                                                                } else {
                                                                  validate20.errors = [
                                                                    {
                                                                      instancePath:
                                                                        instancePath +
                                                                        '/districts/' +
                                                                        i0 +
                                                                        '/lots/' +
                                                                        i7 +
                                                                        '/id',
                                                                      schemaPath:
                                                                        '#/properties/districts/items/properties/lots/items/properties/id/type',
                                                                      keyword: 'type',
                                                                      params: { type: 'string' },
                                                                      message: 'must be string',
                                                                    },
                                                                  ];
                                                                  return false;
                                                                }
                                                              }
                                                              var valid24 = _errs116 === errors;
                                                            } else {
                                                              var valid24 = true;
                                                            }
                                                            if (valid24) {
                                                              if (data52.at !== undefined) {
                                                                let data54 = data52.at;
                                                                const _errs118 = errors;
                                                                if (errors === _errs118) {
                                                                  if (Array.isArray(data54)) {
                                                                    if (data54.length > 2) {
                                                                      validate20.errors = [
                                                                        {
                                                                          instancePath:
                                                                            instancePath +
                                                                            '/districts/' +
                                                                            i0 +
                                                                            '/lots/' +
                                                                            i7 +
                                                                            '/at',
                                                                          schemaPath:
                                                                            '#/properties/districts/items/properties/lots/items/properties/at/maxItems',
                                                                          keyword: 'maxItems',
                                                                          params: { limit: 2 },
                                                                          message:
                                                                            'must NOT have more than 2 items',
                                                                        },
                                                                      ];
                                                                      return false;
                                                                    } else {
                                                                      if (data54.length < 2) {
                                                                        validate20.errors = [
                                                                          {
                                                                            instancePath:
                                                                              instancePath +
                                                                              '/districts/' +
                                                                              i0 +
                                                                              '/lots/' +
                                                                              i7 +
                                                                              '/at',
                                                                            schemaPath:
                                                                              '#/properties/districts/items/properties/lots/items/properties/at/minItems',
                                                                            keyword: 'minItems',
                                                                            params: { limit: 2 },
                                                                            message:
                                                                              'must NOT have fewer than 2 items',
                                                                          },
                                                                        ];
                                                                        return false;
                                                                      } else {
                                                                        const len17 = data54.length;
                                                                        if (len17 > 0) {
                                                                          let data55 = data54[0];
                                                                          const _errs120 = errors;
                                                                          if (!(
                                                                            typeof data55 ==
                                                                              'number' &&
                                                                            !(data55 % 1) &&
                                                                            !isNaN(data55) &&
                                                                            isFinite(data55)
                                                                          )) {
                                                                            validate20.errors = [
                                                                              {
                                                                                instancePath:
                                                                                  instancePath +
                                                                                  '/districts/' +
                                                                                  i0 +
                                                                                  '/lots/' +
                                                                                  i7 +
                                                                                  '/at/0',
                                                                                schemaPath:
                                                                                  '#/properties/districts/items/properties/lots/items/properties/at/prefixItems/0/type',
                                                                                keyword: 'type',
                                                                                params: {
                                                                                  type: 'integer',
                                                                                },
                                                                                message:
                                                                                  'must be integer',
                                                                              },
                                                                            ];
                                                                            return false;
                                                                          }
                                                                          var valid25 =
                                                                            _errs120 === errors;
                                                                        }
                                                                        if (valid25) {
                                                                          if (len17 > 1) {
                                                                            let data56 = data54[1];
                                                                            const _errs122 = errors;
                                                                            if (!(
                                                                              typeof data56 ==
                                                                                'number' &&
                                                                              !(data56 % 1) &&
                                                                              !isNaN(data56) &&
                                                                              isFinite(data56)
                                                                            )) {
                                                                              validate20.errors = [
                                                                                {
                                                                                  instancePath:
                                                                                    instancePath +
                                                                                    '/districts/' +
                                                                                    i0 +
                                                                                    '/lots/' +
                                                                                    i7 +
                                                                                    '/at/1',
                                                                                  schemaPath:
                                                                                    '#/properties/districts/items/properties/lots/items/properties/at/prefixItems/1/type',
                                                                                  keyword: 'type',
                                                                                  params: {
                                                                                    type: 'integer',
                                                                                  },
                                                                                  message:
                                                                                    'must be integer',
                                                                                },
                                                                              ];
                                                                              return false;
                                                                            }
                                                                            var valid25 =
                                                                              _errs122 === errors;
                                                                          }
                                                                          if (valid25) {
                                                                            const len18 =
                                                                              data54.length;
                                                                            if (!(len18 <= 2)) {
                                                                              validate20.errors = [
                                                                                {
                                                                                  instancePath:
                                                                                    instancePath +
                                                                                    '/districts/' +
                                                                                    i0 +
                                                                                    '/lots/' +
                                                                                    i7 +
                                                                                    '/at',
                                                                                  schemaPath:
                                                                                    '#/properties/districts/items/properties/lots/items/properties/at/items',
                                                                                  keyword: 'items',
                                                                                  params: {
                                                                                    limit: 2,
                                                                                  },
                                                                                  message:
                                                                                    'must NOT have more than 2 items',
                                                                                },
                                                                              ];
                                                                              return false;
                                                                            }
                                                                          }
                                                                        }
                                                                      }
                                                                    }
                                                                  } else {
                                                                    validate20.errors = [
                                                                      {
                                                                        instancePath:
                                                                          instancePath +
                                                                          '/districts/' +
                                                                          i0 +
                                                                          '/lots/' +
                                                                          i7 +
                                                                          '/at',
                                                                        schemaPath:
                                                                          '#/properties/districts/items/properties/lots/items/properties/at/type',
                                                                        keyword: 'type',
                                                                        params: { type: 'array' },
                                                                        message: 'must be array',
                                                                      },
                                                                    ];
                                                                    return false;
                                                                  }
                                                                }
                                                                var valid24 = _errs118 === errors;
                                                              } else {
                                                                var valid24 = true;
                                                              }
                                                              if (valid24) {
                                                                if (data52.size !== undefined) {
                                                                  let data57 = data52.size;
                                                                  const _errs124 = errors;
                                                                  if (errors === _errs124) {
                                                                    if (Array.isArray(data57)) {
                                                                      if (data57.length > 2) {
                                                                        validate20.errors = [
                                                                          {
                                                                            instancePath:
                                                                              instancePath +
                                                                              '/districts/' +
                                                                              i0 +
                                                                              '/lots/' +
                                                                              i7 +
                                                                              '/size',
                                                                            schemaPath:
                                                                              '#/properties/districts/items/properties/lots/items/properties/size/maxItems',
                                                                            keyword: 'maxItems',
                                                                            params: { limit: 2 },
                                                                            message:
                                                                              'must NOT have more than 2 items',
                                                                          },
                                                                        ];
                                                                        return false;
                                                                      } else {
                                                                        if (data57.length < 2) {
                                                                          validate20.errors = [
                                                                            {
                                                                              instancePath:
                                                                                instancePath +
                                                                                '/districts/' +
                                                                                i0 +
                                                                                '/lots/' +
                                                                                i7 +
                                                                                '/size',
                                                                              schemaPath:
                                                                                '#/properties/districts/items/properties/lots/items/properties/size/minItems',
                                                                              keyword: 'minItems',
                                                                              params: { limit: 2 },
                                                                              message:
                                                                                'must NOT have fewer than 2 items',
                                                                            },
                                                                          ];
                                                                          return false;
                                                                        } else {
                                                                          const len19 =
                                                                            data57.length;
                                                                          if (len19 > 0) {
                                                                            let data58 = data57[0];
                                                                            const _errs126 = errors;
                                                                            if (!(
                                                                              typeof data58 ==
                                                                                'number' &&
                                                                              !(data58 % 1) &&
                                                                              !isNaN(data58) &&
                                                                              isFinite(data58)
                                                                            )) {
                                                                              validate20.errors = [
                                                                                {
                                                                                  instancePath:
                                                                                    instancePath +
                                                                                    '/districts/' +
                                                                                    i0 +
                                                                                    '/lots/' +
                                                                                    i7 +
                                                                                    '/size/0',
                                                                                  schemaPath:
                                                                                    '#/properties/districts/items/properties/lots/items/properties/size/prefixItems/0/type',
                                                                                  keyword: 'type',
                                                                                  params: {
                                                                                    type: 'integer',
                                                                                  },
                                                                                  message:
                                                                                    'must be integer',
                                                                                },
                                                                              ];
                                                                              return false;
                                                                            }
                                                                            if (
                                                                              errors === _errs126
                                                                            ) {
                                                                              if (
                                                                                typeof data58 ==
                                                                                  'number' &&
                                                                                isFinite(data58)
                                                                              ) {
                                                                                if (
                                                                                  data58 < 1 ||
                                                                                  isNaN(data58)
                                                                                ) {
                                                                                  validate20.errors =
                                                                                    [
                                                                                      {
                                                                                        instancePath:
                                                                                          instancePath +
                                                                                          '/districts/' +
                                                                                          i0 +
                                                                                          '/lots/' +
                                                                                          i7 +
                                                                                          '/size/0',
                                                                                        schemaPath:
                                                                                          '#/properties/districts/items/properties/lots/items/properties/size/prefixItems/0/minimum',
                                                                                        keyword:
                                                                                          'minimum',
                                                                                        params: {
                                                                                          comparison:
                                                                                            '>=',
                                                                                          limit: 1,
                                                                                        },
                                                                                        message:
                                                                                          'must be >= 1',
                                                                                      },
                                                                                    ];
                                                                                  return false;
                                                                                }
                                                                              }
                                                                            }
                                                                            var valid26 =
                                                                              _errs126 === errors;
                                                                          }
                                                                          if (valid26) {
                                                                            if (len19 > 1) {
                                                                              let data59 =
                                                                                data57[1];
                                                                              const _errs128 =
                                                                                errors;
                                                                              if (!(
                                                                                typeof data59 ==
                                                                                  'number' &&
                                                                                !(data59 % 1) &&
                                                                                !isNaN(data59) &&
                                                                                isFinite(data59)
                                                                              )) {
                                                                                validate20.errors =
                                                                                  [
                                                                                    {
                                                                                      instancePath:
                                                                                        instancePath +
                                                                                        '/districts/' +
                                                                                        i0 +
                                                                                        '/lots/' +
                                                                                        i7 +
                                                                                        '/size/1',
                                                                                      schemaPath:
                                                                                        '#/properties/districts/items/properties/lots/items/properties/size/prefixItems/1/type',
                                                                                      keyword:
                                                                                        'type',
                                                                                      params: {
                                                                                        type: 'integer',
                                                                                      },
                                                                                      message:
                                                                                        'must be integer',
                                                                                    },
                                                                                  ];
                                                                                return false;
                                                                              }
                                                                              if (
                                                                                errors === _errs128
                                                                              ) {
                                                                                if (
                                                                                  typeof data59 ==
                                                                                    'number' &&
                                                                                  isFinite(data59)
                                                                                ) {
                                                                                  if (
                                                                                    data59 < 1 ||
                                                                                    isNaN(data59)
                                                                                  ) {
                                                                                    validate20.errors =
                                                                                      [
                                                                                        {
                                                                                          instancePath:
                                                                                            instancePath +
                                                                                            '/districts/' +
                                                                                            i0 +
                                                                                            '/lots/' +
                                                                                            i7 +
                                                                                            '/size/1',
                                                                                          schemaPath:
                                                                                            '#/properties/districts/items/properties/lots/items/properties/size/prefixItems/1/minimum',
                                                                                          keyword:
                                                                                            'minimum',
                                                                                          params: {
                                                                                            comparison:
                                                                                              '>=',
                                                                                            limit: 1,
                                                                                          },
                                                                                          message:
                                                                                            'must be >= 1',
                                                                                        },
                                                                                      ];
                                                                                    return false;
                                                                                  }
                                                                                }
                                                                              }
                                                                              var valid26 =
                                                                                _errs128 === errors;
                                                                            }
                                                                            if (valid26) {
                                                                              const len20 =
                                                                                data57.length;
                                                                              if (!(len20 <= 2)) {
                                                                                validate20.errors =
                                                                                  [
                                                                                    {
                                                                                      instancePath:
                                                                                        instancePath +
                                                                                        '/districts/' +
                                                                                        i0 +
                                                                                        '/lots/' +
                                                                                        i7 +
                                                                                        '/size',
                                                                                      schemaPath:
                                                                                        '#/properties/districts/items/properties/lots/items/properties/size/items',
                                                                                      keyword:
                                                                                        'items',
                                                                                      params: {
                                                                                        limit: 2,
                                                                                      },
                                                                                      message:
                                                                                        'must NOT have more than 2 items',
                                                                                    },
                                                                                  ];
                                                                                return false;
                                                                              }
                                                                            }
                                                                          }
                                                                        }
                                                                      }
                                                                    } else {
                                                                      validate20.errors = [
                                                                        {
                                                                          instancePath:
                                                                            instancePath +
                                                                            '/districts/' +
                                                                            i0 +
                                                                            '/lots/' +
                                                                            i7 +
                                                                            '/size',
                                                                          schemaPath:
                                                                            '#/properties/districts/items/properties/lots/items/properties/size/type',
                                                                          keyword: 'type',
                                                                          params: { type: 'array' },
                                                                          message: 'must be array',
                                                                        },
                                                                      ];
                                                                      return false;
                                                                    }
                                                                  }
                                                                  var valid24 = _errs124 === errors;
                                                                } else {
                                                                  var valid24 = true;
                                                                }
                                                                if (valid24) {
                                                                  if (data52.kind !== undefined) {
                                                                    let data60 = data52.kind;
                                                                    const _errs130 = errors;
                                                                    if (!(
                                                                      data60 === 'shop' ||
                                                                      data60 === 'house' ||
                                                                      data60 === 'landmark' ||
                                                                      data60 === 'park' ||
                                                                      data60 === 'empty'
                                                                    )) {
                                                                      validate20.errors = [
                                                                        {
                                                                          instancePath:
                                                                            instancePath +
                                                                            '/districts/' +
                                                                            i0 +
                                                                            '/lots/' +
                                                                            i7 +
                                                                            '/kind',
                                                                          schemaPath:
                                                                            '#/properties/districts/items/properties/lots/items/properties/kind/enum',
                                                                          keyword: 'enum',
                                                                          params: {
                                                                            allowedValues:
                                                                              schema31.properties
                                                                                .districts.items
                                                                                .properties.lots
                                                                                .items.properties
                                                                                .kind.enum,
                                                                          },
                                                                          message:
                                                                            'must be equal to one of the allowed values',
                                                                        },
                                                                      ];
                                                                      return false;
                                                                    }
                                                                    var valid24 =
                                                                      _errs130 === errors;
                                                                  } else {
                                                                    var valid24 = true;
                                                                  }
                                                                  if (valid24) {
                                                                    if (
                                                                      data52.facing !== undefined
                                                                    ) {
                                                                      let data61 = data52.facing;
                                                                      const _errs131 = errors;
                                                                      if (!(
                                                                        data61 === 'north' ||
                                                                        data61 === 'east' ||
                                                                        data61 === 'south' ||
                                                                        data61 === 'west'
                                                                      )) {
                                                                        validate20.errors = [
                                                                          {
                                                                            instancePath:
                                                                              instancePath +
                                                                              '/districts/' +
                                                                              i0 +
                                                                              '/lots/' +
                                                                              i7 +
                                                                              '/facing',
                                                                            schemaPath:
                                                                              '#/properties/districts/items/properties/lots/items/properties/facing/enum',
                                                                            keyword: 'enum',
                                                                            params: {
                                                                              allowedValues:
                                                                                schema31.properties
                                                                                  .districts.items
                                                                                  .properties.lots
                                                                                  .items.properties
                                                                                  .facing.enum,
                                                                            },
                                                                            message:
                                                                              'must be equal to one of the allowed values',
                                                                          },
                                                                        ];
                                                                        return false;
                                                                      }
                                                                      var valid24 =
                                                                        _errs131 === errors;
                                                                    } else {
                                                                      var valid24 = true;
                                                                    }
                                                                    if (valid24) {
                                                                      if (
                                                                        data52.shop !== undefined
                                                                      ) {
                                                                        let data62 = data52.shop;
                                                                        const _errs132 = errors;
                                                                        if (errors === _errs132) {
                                                                          if (
                                                                            typeof data62 ===
                                                                            'string'
                                                                          ) {
                                                                            if (func1(data62) < 1) {
                                                                              validate20.errors = [
                                                                                {
                                                                                  instancePath:
                                                                                    instancePath +
                                                                                    '/districts/' +
                                                                                    i0 +
                                                                                    '/lots/' +
                                                                                    i7 +
                                                                                    '/shop',
                                                                                  schemaPath:
                                                                                    '#/properties/districts/items/properties/lots/items/properties/shop/minLength',
                                                                                  keyword:
                                                                                    'minLength',
                                                                                  params: {
                                                                                    limit: 1,
                                                                                  },
                                                                                  message:
                                                                                    'must NOT have fewer than 1 characters',
                                                                                },
                                                                              ];
                                                                              return false;
                                                                            }
                                                                          } else {
                                                                            validate20.errors = [
                                                                              {
                                                                                instancePath:
                                                                                  instancePath +
                                                                                  '/districts/' +
                                                                                  i0 +
                                                                                  '/lots/' +
                                                                                  i7 +
                                                                                  '/shop',
                                                                                schemaPath:
                                                                                  '#/properties/districts/items/properties/lots/items/properties/shop/type',
                                                                                keyword: 'type',
                                                                                params: {
                                                                                  type: 'string',
                                                                                },
                                                                                message:
                                                                                  'must be string',
                                                                              },
                                                                            ];
                                                                            return false;
                                                                          }
                                                                        }
                                                                        var valid24 =
                                                                          _errs132 === errors;
                                                                      } else {
                                                                        var valid24 = true;
                                                                      }
                                                                      if (valid24) {
                                                                        if (
                                                                          data52.components !==
                                                                          undefined
                                                                        ) {
                                                                          let data63 =
                                                                            data52.components;
                                                                          const _errs134 = errors;
                                                                          if (errors === _errs134) {
                                                                            if (
                                                                              Array.isArray(data63)
                                                                            ) {
                                                                              var valid27 = true;
                                                                              const len21 =
                                                                                data63.length;
                                                                              for (
                                                                                let i8 = 0;
                                                                                i8 < len21;
                                                                                i8++
                                                                              ) {
                                                                                let data64 =
                                                                                  data63[i8];
                                                                                const _errs136 =
                                                                                  errors;
                                                                                if (
                                                                                  errors ===
                                                                                  _errs136
                                                                                ) {
                                                                                  if (
                                                                                    data64 &&
                                                                                    typeof data64 ==
                                                                                      'object' &&
                                                                                    !Array.isArray(
                                                                                      data64,
                                                                                    )
                                                                                  ) {
                                                                                    let missing11;
                                                                                    if (
                                                                                      (data64.kit ===
                                                                                        undefined &&
                                                                                        (missing11 =
                                                                                          'kit')) ||
                                                                                      (data64.slot ===
                                                                                        undefined &&
                                                                                        (missing11 =
                                                                                          'slot')) ||
                                                                                      (data64.variant ===
                                                                                        undefined &&
                                                                                        (missing11 =
                                                                                          'variant'))
                                                                                    ) {
                                                                                      validate20.errors =
                                                                                        [
                                                                                          {
                                                                                            instancePath:
                                                                                              instancePath +
                                                                                              '/districts/' +
                                                                                              i0 +
                                                                                              '/lots/' +
                                                                                              i7 +
                                                                                              '/components/' +
                                                                                              i8,
                                                                                            schemaPath:
                                                                                              '#/properties/districts/items/properties/lots/items/properties/components/items/required',
                                                                                            keyword:
                                                                                              'required',
                                                                                            params:
                                                                                              {
                                                                                                missingProperty:
                                                                                                  missing11,
                                                                                              },
                                                                                            message:
                                                                                              "must have required property '" +
                                                                                              missing11 +
                                                                                              "'",
                                                                                          },
                                                                                        ];
                                                                                      return false;
                                                                                    } else {
                                                                                      const _errs138 =
                                                                                        errors;
                                                                                      for (const key9 in data64) {
                                                                                        if (!(
                                                                                          key9 ===
                                                                                            'kit' ||
                                                                                          key9 ===
                                                                                            'slot' ||
                                                                                          key9 ===
                                                                                            'variant' ||
                                                                                          key9 ===
                                                                                            'at' ||
                                                                                          key9 ===
                                                                                            'facing'
                                                                                        )) {
                                                                                          validate20.errors =
                                                                                            [
                                                                                              {
                                                                                                instancePath:
                                                                                                  instancePath +
                                                                                                  '/districts/' +
                                                                                                  i0 +
                                                                                                  '/lots/' +
                                                                                                  i7 +
                                                                                                  '/components/' +
                                                                                                  i8,
                                                                                                schemaPath:
                                                                                                  '#/properties/districts/items/properties/lots/items/properties/components/items/additionalProperties',
                                                                                                keyword:
                                                                                                  'additionalProperties',
                                                                                                params:
                                                                                                  {
                                                                                                    additionalProperty:
                                                                                                      key9,
                                                                                                  },
                                                                                                message:
                                                                                                  'must NOT have additional properties',
                                                                                              },
                                                                                            ];
                                                                                          return false;
                                                                                          break;
                                                                                        }
                                                                                      }
                                                                                      if (
                                                                                        _errs138 ===
                                                                                        errors
                                                                                      ) {
                                                                                        if (
                                                                                          data64.kit !==
                                                                                          undefined
                                                                                        ) {
                                                                                          let data65 =
                                                                                            data64.kit;
                                                                                          const _errs139 =
                                                                                            errors;
                                                                                          if (
                                                                                            errors ===
                                                                                            _errs139
                                                                                          ) {
                                                                                            if (
                                                                                              typeof data65 ===
                                                                                              'string'
                                                                                            ) {
                                                                                              if (
                                                                                                func1(
                                                                                                  data65,
                                                                                                ) <
                                                                                                1
                                                                                              ) {
                                                                                                validate20.errors =
                                                                                                  [
                                                                                                    {
                                                                                                      instancePath:
                                                                                                        instancePath +
                                                                                                        '/districts/' +
                                                                                                        i0 +
                                                                                                        '/lots/' +
                                                                                                        i7 +
                                                                                                        '/components/' +
                                                                                                        i8 +
                                                                                                        '/kit',
                                                                                                      schemaPath:
                                                                                                        '#/properties/districts/items/properties/lots/items/properties/components/items/properties/kit/minLength',
                                                                                                      keyword:
                                                                                                        'minLength',
                                                                                                      params:
                                                                                                        {
                                                                                                          limit: 1,
                                                                                                        },
                                                                                                      message:
                                                                                                        'must NOT have fewer than 1 characters',
                                                                                                    },
                                                                                                  ];
                                                                                                return false;
                                                                                              }
                                                                                            } else {
                                                                                              validate20.errors =
                                                                                                [
                                                                                                  {
                                                                                                    instancePath:
                                                                                                      instancePath +
                                                                                                      '/districts/' +
                                                                                                      i0 +
                                                                                                      '/lots/' +
                                                                                                      i7 +
                                                                                                      '/components/' +
                                                                                                      i8 +
                                                                                                      '/kit',
                                                                                                    schemaPath:
                                                                                                      '#/properties/districts/items/properties/lots/items/properties/components/items/properties/kit/type',
                                                                                                    keyword:
                                                                                                      'type',
                                                                                                    params:
                                                                                                      {
                                                                                                        type: 'string',
                                                                                                      },
                                                                                                    message:
                                                                                                      'must be string',
                                                                                                  },
                                                                                                ];
                                                                                              return false;
                                                                                            }
                                                                                          }
                                                                                          var valid28 =
                                                                                            _errs139 ===
                                                                                            errors;
                                                                                        } else {
                                                                                          var valid28 = true;
                                                                                        }
                                                                                        if (
                                                                                          valid28
                                                                                        ) {
                                                                                          if (
                                                                                            data64.slot !==
                                                                                            undefined
                                                                                          ) {
                                                                                            let data66 =
                                                                                              data64.slot;
                                                                                            const _errs141 =
                                                                                              errors;
                                                                                            if (
                                                                                              errors ===
                                                                                              _errs141
                                                                                            ) {
                                                                                              if (
                                                                                                typeof data66 ===
                                                                                                'string'
                                                                                              ) {
                                                                                                if (
                                                                                                  func1(
                                                                                                    data66,
                                                                                                  ) <
                                                                                                  1
                                                                                                ) {
                                                                                                  validate20.errors =
                                                                                                    [
                                                                                                      {
                                                                                                        instancePath:
                                                                                                          instancePath +
                                                                                                          '/districts/' +
                                                                                                          i0 +
                                                                                                          '/lots/' +
                                                                                                          i7 +
                                                                                                          '/components/' +
                                                                                                          i8 +
                                                                                                          '/slot',
                                                                                                        schemaPath:
                                                                                                          '#/properties/districts/items/properties/lots/items/properties/components/items/properties/slot/minLength',
                                                                                                        keyword:
                                                                                                          'minLength',
                                                                                                        params:
                                                                                                          {
                                                                                                            limit: 1,
                                                                                                          },
                                                                                                        message:
                                                                                                          'must NOT have fewer than 1 characters',
                                                                                                      },
                                                                                                    ];
                                                                                                  return false;
                                                                                                }
                                                                                              } else {
                                                                                                validate20.errors =
                                                                                                  [
                                                                                                    {
                                                                                                      instancePath:
                                                                                                        instancePath +
                                                                                                        '/districts/' +
                                                                                                        i0 +
                                                                                                        '/lots/' +
                                                                                                        i7 +
                                                                                                        '/components/' +
                                                                                                        i8 +
                                                                                                        '/slot',
                                                                                                      schemaPath:
                                                                                                        '#/properties/districts/items/properties/lots/items/properties/components/items/properties/slot/type',
                                                                                                      keyword:
                                                                                                        'type',
                                                                                                      params:
                                                                                                        {
                                                                                                          type: 'string',
                                                                                                        },
                                                                                                      message:
                                                                                                        'must be string',
                                                                                                    },
                                                                                                  ];
                                                                                                return false;
                                                                                              }
                                                                                            }
                                                                                            var valid28 =
                                                                                              _errs141 ===
                                                                                              errors;
                                                                                          } else {
                                                                                            var valid28 = true;
                                                                                          }
                                                                                          if (
                                                                                            valid28
                                                                                          ) {
                                                                                            if (
                                                                                              data64.variant !==
                                                                                              undefined
                                                                                            ) {
                                                                                              let data67 =
                                                                                                data64.variant;
                                                                                              const _errs143 =
                                                                                                errors;
                                                                                              if (
                                                                                                errors ===
                                                                                                _errs143
                                                                                              ) {
                                                                                                if (
                                                                                                  typeof data67 ===
                                                                                                  'string'
                                                                                                ) {
                                                                                                  if (
                                                                                                    func1(
                                                                                                      data67,
                                                                                                    ) <
                                                                                                    1
                                                                                                  ) {
                                                                                                    validate20.errors =
                                                                                                      [
                                                                                                        {
                                                                                                          instancePath:
                                                                                                            instancePath +
                                                                                                            '/districts/' +
                                                                                                            i0 +
                                                                                                            '/lots/' +
                                                                                                            i7 +
                                                                                                            '/components/' +
                                                                                                            i8 +
                                                                                                            '/variant',
                                                                                                          schemaPath:
                                                                                                            '#/properties/districts/items/properties/lots/items/properties/components/items/properties/variant/minLength',
                                                                                                          keyword:
                                                                                                            'minLength',
                                                                                                          params:
                                                                                                            {
                                                                                                              limit: 1,
                                                                                                            },
                                                                                                          message:
                                                                                                            'must NOT have fewer than 1 characters',
                                                                                                        },
                                                                                                      ];
                                                                                                    return false;
                                                                                                  }
                                                                                                } else {
                                                                                                  validate20.errors =
                                                                                                    [
                                                                                                      {
                                                                                                        instancePath:
                                                                                                          instancePath +
                                                                                                          '/districts/' +
                                                                                                          i0 +
                                                                                                          '/lots/' +
                                                                                                          i7 +
                                                                                                          '/components/' +
                                                                                                          i8 +
                                                                                                          '/variant',
                                                                                                        schemaPath:
                                                                                                          '#/properties/districts/items/properties/lots/items/properties/components/items/properties/variant/type',
                                                                                                        keyword:
                                                                                                          'type',
                                                                                                        params:
                                                                                                          {
                                                                                                            type: 'string',
                                                                                                          },
                                                                                                        message:
                                                                                                          'must be string',
                                                                                                      },
                                                                                                    ];
                                                                                                  return false;
                                                                                                }
                                                                                              }
                                                                                              var valid28 =
                                                                                                _errs143 ===
                                                                                                errors;
                                                                                            } else {
                                                                                              var valid28 = true;
                                                                                            }
                                                                                            if (
                                                                                              valid28
                                                                                            ) {
                                                                                              if (
                                                                                                data64.at !==
                                                                                                undefined
                                                                                              ) {
                                                                                                let data68 =
                                                                                                  data64.at;
                                                                                                const _errs145 =
                                                                                                  errors;
                                                                                                if (
                                                                                                  errors ===
                                                                                                  _errs145
                                                                                                ) {
                                                                                                  if (
                                                                                                    Array.isArray(
                                                                                                      data68,
                                                                                                    )
                                                                                                  ) {
                                                                                                    if (
                                                                                                      data68.length >
                                                                                                      2
                                                                                                    ) {
                                                                                                      validate20.errors =
                                                                                                        [
                                                                                                          {
                                                                                                            instancePath:
                                                                                                              instancePath +
                                                                                                              '/districts/' +
                                                                                                              i0 +
                                                                                                              '/lots/' +
                                                                                                              i7 +
                                                                                                              '/components/' +
                                                                                                              i8 +
                                                                                                              '/at',
                                                                                                            schemaPath:
                                                                                                              '#/properties/districts/items/properties/lots/items/properties/components/items/properties/at/maxItems',
                                                                                                            keyword:
                                                                                                              'maxItems',
                                                                                                            params:
                                                                                                              {
                                                                                                                limit: 2,
                                                                                                              },
                                                                                                            message:
                                                                                                              'must NOT have more than 2 items',
                                                                                                          },
                                                                                                        ];
                                                                                                      return false;
                                                                                                    } else {
                                                                                                      if (
                                                                                                        data68.length <
                                                                                                        2
                                                                                                      ) {
                                                                                                        validate20.errors =
                                                                                                          [
                                                                                                            {
                                                                                                              instancePath:
                                                                                                                instancePath +
                                                                                                                '/districts/' +
                                                                                                                i0 +
                                                                                                                '/lots/' +
                                                                                                                i7 +
                                                                                                                '/components/' +
                                                                                                                i8 +
                                                                                                                '/at',
                                                                                                              schemaPath:
                                                                                                                '#/properties/districts/items/properties/lots/items/properties/components/items/properties/at/minItems',
                                                                                                              keyword:
                                                                                                                'minItems',
                                                                                                              params:
                                                                                                                {
                                                                                                                  limit: 2,
                                                                                                                },
                                                                                                              message:
                                                                                                                'must NOT have fewer than 2 items',
                                                                                                            },
                                                                                                          ];
                                                                                                        return false;
                                                                                                      } else {
                                                                                                        const len22 =
                                                                                                          data68.length;
                                                                                                        if (
                                                                                                          len22 >
                                                                                                          0
                                                                                                        ) {
                                                                                                          let data69 =
                                                                                                            data68[0];
                                                                                                          const _errs147 =
                                                                                                            errors;
                                                                                                          if (!(
                                                                                                            typeof data69 ==
                                                                                                              'number' &&
                                                                                                            isFinite(
                                                                                                              data69,
                                                                                                            )
                                                                                                          )) {
                                                                                                            validate20.errors =
                                                                                                              [
                                                                                                                {
                                                                                                                  instancePath:
                                                                                                                    instancePath +
                                                                                                                    '/districts/' +
                                                                                                                    i0 +
                                                                                                                    '/lots/' +
                                                                                                                    i7 +
                                                                                                                    '/components/' +
                                                                                                                    i8 +
                                                                                                                    '/at/0',
                                                                                                                  schemaPath:
                                                                                                                    '#/properties/districts/items/properties/lots/items/properties/components/items/properties/at/prefixItems/0/type',
                                                                                                                  keyword:
                                                                                                                    'type',
                                                                                                                  params:
                                                                                                                    {
                                                                                                                      type: 'number',
                                                                                                                    },
                                                                                                                  message:
                                                                                                                    'must be number',
                                                                                                                },
                                                                                                              ];
                                                                                                            return false;
                                                                                                          }
                                                                                                          var valid29 =
                                                                                                            _errs147 ===
                                                                                                            errors;
                                                                                                        }
                                                                                                        if (
                                                                                                          valid29
                                                                                                        ) {
                                                                                                          if (
                                                                                                            len22 >
                                                                                                            1
                                                                                                          ) {
                                                                                                            let data70 =
                                                                                                              data68[1];
                                                                                                            const _errs149 =
                                                                                                              errors;
                                                                                                            if (!(
                                                                                                              typeof data70 ==
                                                                                                                'number' &&
                                                                                                              isFinite(
                                                                                                                data70,
                                                                                                              )
                                                                                                            )) {
                                                                                                              validate20.errors =
                                                                                                                [
                                                                                                                  {
                                                                                                                    instancePath:
                                                                                                                      instancePath +
                                                                                                                      '/districts/' +
                                                                                                                      i0 +
                                                                                                                      '/lots/' +
                                                                                                                      i7 +
                                                                                                                      '/components/' +
                                                                                                                      i8 +
                                                                                                                      '/at/1',
                                                                                                                    schemaPath:
                                                                                                                      '#/properties/districts/items/properties/lots/items/properties/components/items/properties/at/prefixItems/1/type',
                                                                                                                    keyword:
                                                                                                                      'type',
                                                                                                                    params:
                                                                                                                      {
                                                                                                                        type: 'number',
                                                                                                                      },
                                                                                                                    message:
                                                                                                                      'must be number',
                                                                                                                  },
                                                                                                                ];
                                                                                                              return false;
                                                                                                            }
                                                                                                            var valid29 =
                                                                                                              _errs149 ===
                                                                                                              errors;
                                                                                                          }
                                                                                                          if (
                                                                                                            valid29
                                                                                                          ) {
                                                                                                            const len23 =
                                                                                                              data68.length;
                                                                                                            if (
                                                                                                              !(
                                                                                                                len23 <=
                                                                                                                2
                                                                                                              )
                                                                                                            ) {
                                                                                                              validate20.errors =
                                                                                                                [
                                                                                                                  {
                                                                                                                    instancePath:
                                                                                                                      instancePath +
                                                                                                                      '/districts/' +
                                                                                                                      i0 +
                                                                                                                      '/lots/' +
                                                                                                                      i7 +
                                                                                                                      '/components/' +
                                                                                                                      i8 +
                                                                                                                      '/at',
                                                                                                                    schemaPath:
                                                                                                                      '#/properties/districts/items/properties/lots/items/properties/components/items/properties/at/items',
                                                                                                                    keyword:
                                                                                                                      'items',
                                                                                                                    params:
                                                                                                                      {
                                                                                                                        limit: 2,
                                                                                                                      },
                                                                                                                    message:
                                                                                                                      'must NOT have more than 2 items',
                                                                                                                  },
                                                                                                                ];
                                                                                                              return false;
                                                                                                            }
                                                                                                          }
                                                                                                        }
                                                                                                      }
                                                                                                    }
                                                                                                  } else {
                                                                                                    validate20.errors =
                                                                                                      [
                                                                                                        {
                                                                                                          instancePath:
                                                                                                            instancePath +
                                                                                                            '/districts/' +
                                                                                                            i0 +
                                                                                                            '/lots/' +
                                                                                                            i7 +
                                                                                                            '/components/' +
                                                                                                            i8 +
                                                                                                            '/at',
                                                                                                          schemaPath:
                                                                                                            '#/properties/districts/items/properties/lots/items/properties/components/items/properties/at/type',
                                                                                                          keyword:
                                                                                                            'type',
                                                                                                          params:
                                                                                                            {
                                                                                                              type: 'array',
                                                                                                            },
                                                                                                          message:
                                                                                                            'must be array',
                                                                                                        },
                                                                                                      ];
                                                                                                    return false;
                                                                                                  }
                                                                                                }
                                                                                                var valid28 =
                                                                                                  _errs145 ===
                                                                                                  errors;
                                                                                              } else {
                                                                                                var valid28 = true;
                                                                                              }
                                                                                              if (
                                                                                                valid28
                                                                                              ) {
                                                                                                if (
                                                                                                  data64.facing !==
                                                                                                  undefined
                                                                                                ) {
                                                                                                  let data71 =
                                                                                                    data64.facing;
                                                                                                  const _errs151 =
                                                                                                    errors;
                                                                                                  if (!(
                                                                                                    data71 ===
                                                                                                      'north' ||
                                                                                                    data71 ===
                                                                                                      'east' ||
                                                                                                    data71 ===
                                                                                                      'south' ||
                                                                                                    data71 ===
                                                                                                      'west'
                                                                                                  )) {
                                                                                                    validate20.errors =
                                                                                                      [
                                                                                                        {
                                                                                                          instancePath:
                                                                                                            instancePath +
                                                                                                            '/districts/' +
                                                                                                            i0 +
                                                                                                            '/lots/' +
                                                                                                            i7 +
                                                                                                            '/components/' +
                                                                                                            i8 +
                                                                                                            '/facing',
                                                                                                          schemaPath:
                                                                                                            '#/properties/districts/items/properties/lots/items/properties/components/items/properties/facing/enum',
                                                                                                          keyword:
                                                                                                            'enum',
                                                                                                          params:
                                                                                                            {
                                                                                                              allowedValues:
                                                                                                                schema31
                                                                                                                  .properties
                                                                                                                  .districts
                                                                                                                  .items
                                                                                                                  .properties
                                                                                                                  .lots
                                                                                                                  .items
                                                                                                                  .properties
                                                                                                                  .components
                                                                                                                  .items
                                                                                                                  .properties
                                                                                                                  .facing
                                                                                                                  .enum,
                                                                                                            },
                                                                                                          message:
                                                                                                            'must be equal to one of the allowed values',
                                                                                                        },
                                                                                                      ];
                                                                                                    return false;
                                                                                                  }
                                                                                                  var valid28 =
                                                                                                    _errs151 ===
                                                                                                    errors;
                                                                                                } else {
                                                                                                  var valid28 = true;
                                                                                                }
                                                                                              }
                                                                                            }
                                                                                          }
                                                                                        }
                                                                                      }
                                                                                    }
                                                                                  } else {
                                                                                    validate20.errors =
                                                                                      [
                                                                                        {
                                                                                          instancePath:
                                                                                            instancePath +
                                                                                            '/districts/' +
                                                                                            i0 +
                                                                                            '/lots/' +
                                                                                            i7 +
                                                                                            '/components/' +
                                                                                            i8,
                                                                                          schemaPath:
                                                                                            '#/properties/districts/items/properties/lots/items/properties/components/items/type',
                                                                                          keyword:
                                                                                            'type',
                                                                                          params: {
                                                                                            type: 'object',
                                                                                          },
                                                                                          message:
                                                                                            'must be object',
                                                                                        },
                                                                                      ];
                                                                                    return false;
                                                                                  }
                                                                                }
                                                                                var valid27 =
                                                                                  _errs136 ===
                                                                                  errors;
                                                                                if (!valid27) {
                                                                                  break;
                                                                                }
                                                                              }
                                                                            } else {
                                                                              validate20.errors = [
                                                                                {
                                                                                  instancePath:
                                                                                    instancePath +
                                                                                    '/districts/' +
                                                                                    i0 +
                                                                                    '/lots/' +
                                                                                    i7 +
                                                                                    '/components',
                                                                                  schemaPath:
                                                                                    '#/properties/districts/items/properties/lots/items/properties/components/type',
                                                                                  keyword: 'type',
                                                                                  params: {
                                                                                    type: 'array',
                                                                                  },
                                                                                  message:
                                                                                    'must be array',
                                                                                },
                                                                              ];
                                                                              return false;
                                                                            }
                                                                          }
                                                                          var valid24 =
                                                                            _errs134 === errors;
                                                                        } else {
                                                                          var valid24 = true;
                                                                        }
                                                                      }
                                                                    }
                                                                  }
                                                                }
                                                              }
                                                            }
                                                          }
                                                        }
                                                      } else {
                                                        validate20.errors = [
                                                          {
                                                            instancePath:
                                                              instancePath +
                                                              '/districts/' +
                                                              i0 +
                                                              '/lots/' +
                                                              i7,
                                                            schemaPath:
                                                              '#/properties/districts/items/properties/lots/items/type',
                                                            keyword: 'type',
                                                            params: { type: 'object' },
                                                            message: 'must be object',
                                                          },
                                                        ];
                                                        return false;
                                                      }
                                                    }
                                                    var valid23 = _errs113 === errors;
                                                    if (!valid23) {
                                                      break;
                                                    }
                                                  }
                                                } else {
                                                  validate20.errors = [
                                                    {
                                                      instancePath:
                                                        instancePath + '/districts/' + i0 + '/lots',
                                                      schemaPath:
                                                        '#/properties/districts/items/properties/lots/type',
                                                      keyword: 'type',
                                                      params: { type: 'array' },
                                                      message: 'must be array',
                                                    },
                                                  ];
                                                  return false;
                                                }
                                              }
                                              var valid2 = _errs111 === errors;
                                            } else {
                                              var valid2 = true;
                                            }
                                          }
                                        }
                                      }
                                    }
                                  }
                                }
                              }
                            }
                          } else {
                            validate20.errors = [
                              {
                                instancePath: instancePath + '/districts/' + i0,
                                schemaPath: '#/properties/districts/items/type',
                                keyword: 'type',
                                params: { type: 'object' },
                                message: 'must be object',
                              },
                            ];
                            return false;
                          }
                        }
                        var valid1 = _errs9 === errors;
                        if (!valid1) {
                          break;
                        }
                      }
                    } else {
                      validate20.errors = [
                        {
                          instancePath: instancePath + '/districts',
                          schemaPath: '#/properties/districts/type',
                          keyword: 'type',
                          params: { type: 'array' },
                          message: 'must be array',
                        },
                      ];
                      return false;
                    }
                  }
                  var valid0 = _errs7 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.pending !== undefined) {
                    let data72 = data.pending;
                    const _errs152 = errors;
                    if (errors === _errs152) {
                      if (Array.isArray(data72)) {
                        var valid30 = true;
                        const len24 = data72.length;
                        for (let i9 = 0; i9 < len24; i9++) {
                          let data73 = data72[i9];
                          const _errs154 = errors;
                          if (errors === _errs154) {
                            if (data73 && typeof data73 == 'object' && !Array.isArray(data73)) {
                              let missing12;
                              if (
                                (data73.kit === undefined && (missing12 = 'kit')) ||
                                (data73.slot === undefined && (missing12 = 'slot')) ||
                                (data73.issue === undefined && (missing12 = 'issue'))
                              ) {
                                validate20.errors = [
                                  {
                                    instancePath: instancePath + '/pending/' + i9,
                                    schemaPath: '#/properties/pending/items/required',
                                    keyword: 'required',
                                    params: { missingProperty: missing12 },
                                    message: "must have required property '" + missing12 + "'",
                                  },
                                ];
                                return false;
                              } else {
                                const _errs156 = errors;
                                for (const key10 in data73) {
                                  if (!(
                                    key10 === 'kit' ||
                                    key10 === 'slot' ||
                                    key10 === 'variant' ||
                                    key10 === 'issue'
                                  )) {
                                    validate20.errors = [
                                      {
                                        instancePath: instancePath + '/pending/' + i9,
                                        schemaPath:
                                          '#/properties/pending/items/additionalProperties',
                                        keyword: 'additionalProperties',
                                        params: { additionalProperty: key10 },
                                        message: 'must NOT have additional properties',
                                      },
                                    ];
                                    return false;
                                    break;
                                  }
                                }
                                if (_errs156 === errors) {
                                  if (data73.kit !== undefined) {
                                    let data74 = data73.kit;
                                    const _errs157 = errors;
                                    if (errors === _errs157) {
                                      if (typeof data74 === 'string') {
                                        if (func1(data74) < 1) {
                                          validate20.errors = [
                                            {
                                              instancePath:
                                                instancePath + '/pending/' + i9 + '/kit',
                                              schemaPath:
                                                '#/properties/pending/items/properties/kit/minLength',
                                              keyword: 'minLength',
                                              params: { limit: 1 },
                                              message: 'must NOT have fewer than 1 characters',
                                            },
                                          ];
                                          return false;
                                        }
                                      } else {
                                        validate20.errors = [
                                          {
                                            instancePath: instancePath + '/pending/' + i9 + '/kit',
                                            schemaPath:
                                              '#/properties/pending/items/properties/kit/type',
                                            keyword: 'type',
                                            params: { type: 'string' },
                                            message: 'must be string',
                                          },
                                        ];
                                        return false;
                                      }
                                    }
                                    var valid31 = _errs157 === errors;
                                  } else {
                                    var valid31 = true;
                                  }
                                  if (valid31) {
                                    if (data73.slot !== undefined) {
                                      let data75 = data73.slot;
                                      const _errs159 = errors;
                                      if (errors === _errs159) {
                                        if (typeof data75 === 'string') {
                                          if (func1(data75) < 1) {
                                            validate20.errors = [
                                              {
                                                instancePath:
                                                  instancePath + '/pending/' + i9 + '/slot',
                                                schemaPath:
                                                  '#/properties/pending/items/properties/slot/minLength',
                                                keyword: 'minLength',
                                                params: { limit: 1 },
                                                message: 'must NOT have fewer than 1 characters',
                                              },
                                            ];
                                            return false;
                                          }
                                        } else {
                                          validate20.errors = [
                                            {
                                              instancePath:
                                                instancePath + '/pending/' + i9 + '/slot',
                                              schemaPath:
                                                '#/properties/pending/items/properties/slot/type',
                                              keyword: 'type',
                                              params: { type: 'string' },
                                              message: 'must be string',
                                            },
                                          ];
                                          return false;
                                        }
                                      }
                                      var valid31 = _errs159 === errors;
                                    } else {
                                      var valid31 = true;
                                    }
                                    if (valid31) {
                                      if (data73.variant !== undefined) {
                                        let data76 = data73.variant;
                                        const _errs161 = errors;
                                        if (errors === _errs161) {
                                          if (typeof data76 === 'string') {
                                            if (func1(data76) < 1) {
                                              validate20.errors = [
                                                {
                                                  instancePath:
                                                    instancePath + '/pending/' + i9 + '/variant',
                                                  schemaPath:
                                                    '#/properties/pending/items/properties/variant/minLength',
                                                  keyword: 'minLength',
                                                  params: { limit: 1 },
                                                  message: 'must NOT have fewer than 1 characters',
                                                },
                                              ];
                                              return false;
                                            }
                                          } else {
                                            validate20.errors = [
                                              {
                                                instancePath:
                                                  instancePath + '/pending/' + i9 + '/variant',
                                                schemaPath:
                                                  '#/properties/pending/items/properties/variant/type',
                                                keyword: 'type',
                                                params: { type: 'string' },
                                                message: 'must be string',
                                              },
                                            ];
                                            return false;
                                          }
                                        }
                                        var valid31 = _errs161 === errors;
                                      } else {
                                        var valid31 = true;
                                      }
                                      if (valid31) {
                                        if (data73.issue !== undefined) {
                                          let data77 = data73.issue;
                                          const _errs163 = errors;
                                          if (!(
                                            typeof data77 == 'number' &&
                                            !(data77 % 1) &&
                                            !isNaN(data77) &&
                                            isFinite(data77)
                                          )) {
                                            validate20.errors = [
                                              {
                                                instancePath:
                                                  instancePath + '/pending/' + i9 + '/issue',
                                                schemaPath:
                                                  '#/properties/pending/items/properties/issue/type',
                                                keyword: 'type',
                                                params: { type: 'integer' },
                                                message: 'must be integer',
                                              },
                                            ];
                                            return false;
                                          }
                                          if (errors === _errs163) {
                                            if (typeof data77 == 'number' && isFinite(data77)) {
                                              if (data77 < 1 || isNaN(data77)) {
                                                validate20.errors = [
                                                  {
                                                    instancePath:
                                                      instancePath + '/pending/' + i9 + '/issue',
                                                    schemaPath:
                                                      '#/properties/pending/items/properties/issue/minimum',
                                                    keyword: 'minimum',
                                                    params: { comparison: '>=', limit: 1 },
                                                    message: 'must be >= 1',
                                                  },
                                                ];
                                                return false;
                                              }
                                            }
                                          }
                                          var valid31 = _errs163 === errors;
                                        } else {
                                          var valid31 = true;
                                        }
                                      }
                                    }
                                  }
                                }
                              }
                            } else {
                              validate20.errors = [
                                {
                                  instancePath: instancePath + '/pending/' + i9,
                                  schemaPath: '#/properties/pending/items/type',
                                  keyword: 'type',
                                  params: { type: 'object' },
                                  message: 'must be object',
                                },
                              ];
                              return false;
                            }
                          }
                          var valid30 = _errs154 === errors;
                          if (!valid30) {
                            break;
                          }
                        }
                      } else {
                        validate20.errors = [
                          {
                            instancePath: instancePath + '/pending',
                            schemaPath: '#/properties/pending/type',
                            keyword: 'type',
                            params: { type: 'array' },
                            message: 'must be array',
                          },
                        ];
                        return false;
                      }
                    }
                    var valid0 = _errs152 === errors;
                  } else {
                    var valid0 = true;
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate20.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate20.errors = vErrors;
  return errors === 0;
}
validate20.evaluated = { props: true, dynamicProps: false, dynamicItems: false };

export const validateStreetBlock = validate21;
const schema32 = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://netverse3d.github.io/contracts/world/v1/street-block.schema.json',
  title: 'Street block',
  description:
    'Một khối phố trên lưới ô đường 4 m: các ô mặt hẻm, dải vỉa hè, lô tiệm 2 × 2 ô với mặt tiền nhà ống xếp tầng, và đồ đường phố. Toạ độ ô đếm từ góc tây-bắc; mặt tiền của lô quay về phía facing.',
  'x-status': 'draft',
  type: 'object',
  required: ['id', 'name', 'cells', 'roads', 'lots'],
  additionalProperties: false,
  properties: {
    id: { type: 'string', pattern: '^[a-z0-9-]+$' },
    name: { type: 'string', minLength: 1 },
    cells: {
      description: 'Kích thước khối [rộng, sâu] tính bằng ô 4 m.',
      type: 'array',
      minItems: 2,
      maxItems: 2,
      items: { type: 'integer', minimum: 1 },
    },
    roads: { type: 'array', items: { $ref: '#/$defs/road' } },
    sidewalks: { type: 'array', items: { $ref: '#/$defs/sidewalk' } },
    lots: { type: 'array', items: { $ref: '#/$defs/lot' } },
    props: { type: 'array', items: { $ref: '#/$defs/prop' } },
    variants: {
      description: 'Biến thể mặc định cho từng ô đồ phố; lô có thể ghi đè tầng và mái.',
      type: 'object',
      additionalProperties: { type: 'string', pattern: '^[a-z]$' },
    },
  },
  $defs: {
    cell: {
      description:
        'Ô [x, z]: x đếm từ cạnh west (0) sang east, z đếm từ cạnh north (0) xuống south.',
      type: 'array',
      minItems: 2,
      maxItems: 2,
      items: { type: 'integer', minimum: 0 },
    },
    facing: {
      description: 'Hướng mặt phố của lô hay hướng dọc của ô đường; south là phía z lớn.',
      enum: ['north', 'south', 'east', 'west'],
    },
    metres: { type: 'array', minItems: 2, maxItems: 2, items: { type: 'number' } },
    road: {
      type: 'object',
      required: ['cell', 'kind'],
      additionalProperties: false,
      properties: {
        cell: { $ref: '#/$defs/cell' },
        kind: {
          description:
            'straight có rãnh hai mép, corner có rãnh hai mép kề, tee có rãnh một mép, cross là ngã tư hẻm không có rãnh ngang lòng đường.',
          enum: ['straight', 'corner', 'tee', 'cross'],
        },
        facing: { $ref: '#/$defs/facing' },
      },
    },
    sidewalk: {
      type: 'object',
      required: ['cell', 'side'],
      additionalProperties: false,
      properties: {
        cell: { $ref: '#/$defs/cell' },
        side: { description: 'Cạnh của ô mà dải vỉa hè 4 × 1 m bám vào.', $ref: '#/$defs/facing' },
      },
    },
    lot: {
      type: 'object',
      required: ['id', 'cell', 'facing'],
      additionalProperties: false,
      properties: {
        id: { type: 'string', pattern: '^[a-z0-9-]+$' },
        cell: { description: 'Ô góc tây-bắc của lô 2 × 2 ô.', $ref: '#/$defs/cell' },
        facing: { $ref: '#/$defs/facing' },
        kind: {
          description:
            'shop (mặc định) dựng mặt tiền; empty giữ lô và đồ nhưng không dựng mặt tiền.',
          enum: ['shop', 'empty'],
        },
        shop: { description: 'Mã công thức tiệm đang thuê lô, nếu có.', type: 'string' },
        storeys: {
          description: 'Biến thể tầng lầu từ thấp lên cao; rỗng là nhà một tầng.',
          type: 'array',
          items: { type: 'string', pattern: '^[a-z]$' },
        },
        roof: { type: 'string', pattern: '^[a-z]$' },
        props: {
          description: 'Đồ đặt trên vỉa hè trước lô, toạ độ mét tính từ tâm mép phố của lô.',
          type: 'array',
          items: { $ref: '#/$defs/prop' },
        },
      },
    },
    prop: {
      type: 'object',
      required: ['slot', 'at'],
      additionalProperties: false,
      properties: {
        kit: {
          description: 'Tên bộ chứa món, không có đuôi .glb; bỏ trống dùng street-parts.',
          type: 'string',
          pattern: '^[a-z][a-z0-9-]*$',
        },
        slot: { type: 'string', pattern: '^[a-z]+$' },
        variant: { type: 'string', pattern: '^[a-z]$' },
        at: {
          description:
            'Với props của khối: mét [x, z] từ góc tây-bắc. Với props của lô: [dọc mặt tiền theo chiều trái sang phải khi nhìn từ phố vào nhà, ra phố] tính từ tâm mép phố của lô.',
          $ref: '#/$defs/metres',
        },
        facing: { $ref: '#/$defs/facing' },
      },
    },
  },
};
const pattern4 = new RegExp('^[a-z0-9-]+$', 'u');
const pattern6 = new RegExp('^[a-z]$', 'u');
const schema33 = {
  type: 'object',
  required: ['cell', 'kind'],
  additionalProperties: false,
  properties: {
    cell: { $ref: '#/$defs/cell' },
    kind: {
      description:
        'straight có rãnh hai mép, corner có rãnh hai mép kề, tee có rãnh một mép, cross là ngã tư hẻm không có rãnh ngang lòng đường.',
      enum: ['straight', 'corner', 'tee', 'cross'],
    },
    facing: { $ref: '#/$defs/facing' },
  },
};
const schema34 = {
  description: 'Ô [x, z]: x đếm từ cạnh west (0) sang east, z đếm từ cạnh north (0) xuống south.',
  type: 'array',
  minItems: 2,
  maxItems: 2,
  items: { type: 'integer', minimum: 0 },
};
const schema35 = {
  description: 'Hướng mặt phố của lô hay hướng dọc của ô đường; south là phía z lớn.',
  enum: ['north', 'south', 'east', 'west'],
};

function validate22(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data, dynamicAnchors = {} } = {},
) {
  let vErrors = null;
  let errors = 0;
  const evaluated0 = validate22.evaluated;
  if (evaluated0.dynamicProps) {
    evaluated0.props = undefined;
  }
  if (evaluated0.dynamicItems) {
    evaluated0.items = undefined;
  }
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.cell === undefined && (missing0 = 'cell')) ||
        (data.kind === undefined && (missing0 = 'kind'))
      ) {
        validate22.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === 'cell' || key0 === 'kind' || key0 === 'facing')) {
            validate22.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.cell !== undefined) {
            let data0 = data.cell;
            const _errs2 = errors;
            const _errs3 = errors;
            if (errors === _errs3) {
              if (Array.isArray(data0)) {
                if (data0.length > 2) {
                  validate22.errors = [
                    {
                      instancePath: instancePath + '/cell',
                      schemaPath: '#/$defs/cell/maxItems',
                      keyword: 'maxItems',
                      params: { limit: 2 },
                      message: 'must NOT have more than 2 items',
                    },
                  ];
                  return false;
                } else {
                  if (data0.length < 2) {
                    validate22.errors = [
                      {
                        instancePath: instancePath + '/cell',
                        schemaPath: '#/$defs/cell/minItems',
                        keyword: 'minItems',
                        params: { limit: 2 },
                        message: 'must NOT have fewer than 2 items',
                      },
                    ];
                    return false;
                  } else {
                    var valid2 = true;
                    const len0 = data0.length;
                    for (let i0 = 0; i0 < len0; i0++) {
                      let data1 = data0[i0];
                      const _errs5 = errors;
                      if (!(
                        typeof data1 == 'number' &&
                        !(data1 % 1) &&
                        !isNaN(data1) &&
                        isFinite(data1)
                      )) {
                        validate22.errors = [
                          {
                            instancePath: instancePath + '/cell/' + i0,
                            schemaPath: '#/$defs/cell/items/type',
                            keyword: 'type',
                            params: { type: 'integer' },
                            message: 'must be integer',
                          },
                        ];
                        return false;
                      }
                      if (errors === _errs5) {
                        if (typeof data1 == 'number' && isFinite(data1)) {
                          if (data1 < 0 || isNaN(data1)) {
                            validate22.errors = [
                              {
                                instancePath: instancePath + '/cell/' + i0,
                                schemaPath: '#/$defs/cell/items/minimum',
                                keyword: 'minimum',
                                params: { comparison: '>=', limit: 0 },
                                message: 'must be >= 0',
                              },
                            ];
                            return false;
                          }
                        }
                      }
                      var valid2 = _errs5 === errors;
                      if (!valid2) {
                        break;
                      }
                    }
                  }
                }
              } else {
                validate22.errors = [
                  {
                    instancePath: instancePath + '/cell',
                    schemaPath: '#/$defs/cell/type',
                    keyword: 'type',
                    params: { type: 'array' },
                    message: 'must be array',
                  },
                ];
                return false;
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.kind !== undefined) {
              let data2 = data.kind;
              const _errs7 = errors;
              if (!(
                data2 === 'straight' ||
                data2 === 'corner' ||
                data2 === 'tee' ||
                data2 === 'cross'
              )) {
                validate22.errors = [
                  {
                    instancePath: instancePath + '/kind',
                    schemaPath: '#/properties/kind/enum',
                    keyword: 'enum',
                    params: { allowedValues: schema33.properties.kind.enum },
                    message: 'must be equal to one of the allowed values',
                  },
                ];
                return false;
              }
              var valid0 = _errs7 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.facing !== undefined) {
                let data3 = data.facing;
                const _errs8 = errors;
                if (!(
                  data3 === 'north' ||
                  data3 === 'south' ||
                  data3 === 'east' ||
                  data3 === 'west'
                )) {
                  validate22.errors = [
                    {
                      instancePath: instancePath + '/facing',
                      schemaPath: '#/$defs/facing/enum',
                      keyword: 'enum',
                      params: { allowedValues: schema35.enum },
                      message: 'must be equal to one of the allowed values',
                    },
                  ];
                  return false;
                }
                var valid0 = _errs8 === errors;
              } else {
                var valid0 = true;
              }
            }
          }
        }
      }
    } else {
      validate22.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate22.errors = vErrors;
  return errors === 0;
}
validate22.evaluated = { props: true, dynamicProps: false, dynamicItems: false };

const schema36 = {
  type: 'object',
  required: ['cell', 'side'],
  additionalProperties: false,
  properties: {
    cell: { $ref: '#/$defs/cell' },
    side: { description: 'Cạnh của ô mà dải vỉa hè 4 × 1 m bám vào.', $ref: '#/$defs/facing' },
  },
};

function validate24(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data, dynamicAnchors = {} } = {},
) {
  let vErrors = null;
  let errors = 0;
  const evaluated0 = validate24.evaluated;
  if (evaluated0.dynamicProps) {
    evaluated0.props = undefined;
  }
  if (evaluated0.dynamicItems) {
    evaluated0.items = undefined;
  }
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.cell === undefined && (missing0 = 'cell')) ||
        (data.side === undefined && (missing0 = 'side'))
      ) {
        validate24.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(key0 === 'cell' || key0 === 'side')) {
            validate24.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.cell !== undefined) {
            let data0 = data.cell;
            const _errs2 = errors;
            const _errs3 = errors;
            if (errors === _errs3) {
              if (Array.isArray(data0)) {
                if (data0.length > 2) {
                  validate24.errors = [
                    {
                      instancePath: instancePath + '/cell',
                      schemaPath: '#/$defs/cell/maxItems',
                      keyword: 'maxItems',
                      params: { limit: 2 },
                      message: 'must NOT have more than 2 items',
                    },
                  ];
                  return false;
                } else {
                  if (data0.length < 2) {
                    validate24.errors = [
                      {
                        instancePath: instancePath + '/cell',
                        schemaPath: '#/$defs/cell/minItems',
                        keyword: 'minItems',
                        params: { limit: 2 },
                        message: 'must NOT have fewer than 2 items',
                      },
                    ];
                    return false;
                  } else {
                    var valid2 = true;
                    const len0 = data0.length;
                    for (let i0 = 0; i0 < len0; i0++) {
                      let data1 = data0[i0];
                      const _errs5 = errors;
                      if (!(
                        typeof data1 == 'number' &&
                        !(data1 % 1) &&
                        !isNaN(data1) &&
                        isFinite(data1)
                      )) {
                        validate24.errors = [
                          {
                            instancePath: instancePath + '/cell/' + i0,
                            schemaPath: '#/$defs/cell/items/type',
                            keyword: 'type',
                            params: { type: 'integer' },
                            message: 'must be integer',
                          },
                        ];
                        return false;
                      }
                      if (errors === _errs5) {
                        if (typeof data1 == 'number' && isFinite(data1)) {
                          if (data1 < 0 || isNaN(data1)) {
                            validate24.errors = [
                              {
                                instancePath: instancePath + '/cell/' + i0,
                                schemaPath: '#/$defs/cell/items/minimum',
                                keyword: 'minimum',
                                params: { comparison: '>=', limit: 0 },
                                message: 'must be >= 0',
                              },
                            ];
                            return false;
                          }
                        }
                      }
                      var valid2 = _errs5 === errors;
                      if (!valid2) {
                        break;
                      }
                    }
                  }
                }
              } else {
                validate24.errors = [
                  {
                    instancePath: instancePath + '/cell',
                    schemaPath: '#/$defs/cell/type',
                    keyword: 'type',
                    params: { type: 'array' },
                    message: 'must be array',
                  },
                ];
                return false;
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.side !== undefined) {
              let data2 = data.side;
              const _errs7 = errors;
              if (!(
                data2 === 'north' ||
                data2 === 'south' ||
                data2 === 'east' ||
                data2 === 'west'
              )) {
                validate24.errors = [
                  {
                    instancePath: instancePath + '/side',
                    schemaPath: '#/$defs/facing/enum',
                    keyword: 'enum',
                    params: { allowedValues: schema35.enum },
                    message: 'must be equal to one of the allowed values',
                  },
                ];
                return false;
              }
              var valid0 = _errs7 === errors;
            } else {
              var valid0 = true;
            }
          }
        }
      }
    } else {
      validate24.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate24.errors = vErrors;
  return errors === 0;
}
validate24.evaluated = { props: true, dynamicProps: false, dynamicItems: false };

const schema39 = {
  type: 'object',
  required: ['id', 'cell', 'facing'],
  additionalProperties: false,
  properties: {
    id: { type: 'string', pattern: '^[a-z0-9-]+$' },
    cell: { description: 'Ô góc tây-bắc của lô 2 × 2 ô.', $ref: '#/$defs/cell' },
    facing: { $ref: '#/$defs/facing' },
    kind: {
      description: 'shop (mặc định) dựng mặt tiền; empty giữ lô và đồ nhưng không dựng mặt tiền.',
      enum: ['shop', 'empty'],
    },
    shop: { description: 'Mã công thức tiệm đang thuê lô, nếu có.', type: 'string' },
    storeys: {
      description: 'Biến thể tầng lầu từ thấp lên cao; rỗng là nhà một tầng.',
      type: 'array',
      items: { type: 'string', pattern: '^[a-z]$' },
    },
    roof: { type: 'string', pattern: '^[a-z]$' },
    props: {
      description: 'Đồ đặt trên vỉa hè trước lô, toạ độ mét tính từ tâm mép phố của lô.',
      type: 'array',
      items: { $ref: '#/$defs/prop' },
    },
  },
};
const schema42 = {
  type: 'object',
  required: ['slot', 'at'],
  additionalProperties: false,
  properties: {
    kit: {
      description: 'Tên bộ chứa món, không có đuôi .glb; bỏ trống dùng street-parts.',
      type: 'string',
      pattern: '^[a-z][a-z0-9-]*$',
    },
    slot: { type: 'string', pattern: '^[a-z]+$' },
    variant: { type: 'string', pattern: '^[a-z]$' },
    at: {
      description:
        'Với props của khối: mét [x, z] từ góc tây-bắc. Với props của lô: [dọc mặt tiền theo chiều trái sang phải khi nhìn từ phố vào nhà, ra phố] tính từ tâm mép phố của lô.',
      $ref: '#/$defs/metres',
    },
    facing: { $ref: '#/$defs/facing' },
  },
};
const schema43 = { type: 'array', minItems: 2, maxItems: 2, items: { type: 'number' } };
const pattern8 = new RegExp('^[a-z][a-z0-9-]*$', 'u');
const pattern9 = new RegExp('^[a-z]+$', 'u');

function validate27(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data, dynamicAnchors = {} } = {},
) {
  let vErrors = null;
  let errors = 0;
  const evaluated0 = validate27.evaluated;
  if (evaluated0.dynamicProps) {
    evaluated0.props = undefined;
  }
  if (evaluated0.dynamicItems) {
    evaluated0.items = undefined;
  }
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.slot === undefined && (missing0 = 'slot')) ||
        (data.at === undefined && (missing0 = 'at'))
      ) {
        validate27.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(
            key0 === 'kit' ||
            key0 === 'slot' ||
            key0 === 'variant' ||
            key0 === 'at' ||
            key0 === 'facing'
          )) {
            validate27.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.kit !== undefined) {
            let data0 = data.kit;
            const _errs2 = errors;
            if (errors === _errs2) {
              if (typeof data0 === 'string') {
                if (!pattern8.test(data0)) {
                  validate27.errors = [
                    {
                      instancePath: instancePath + '/kit',
                      schemaPath: '#/properties/kit/pattern',
                      keyword: 'pattern',
                      params: { pattern: '^[a-z][a-z0-9-]*$' },
                      message: 'must match pattern "' + '^[a-z][a-z0-9-]*$' + '"',
                    },
                  ];
                  return false;
                }
              } else {
                validate27.errors = [
                  {
                    instancePath: instancePath + '/kit',
                    schemaPath: '#/properties/kit/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  },
                ];
                return false;
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.slot !== undefined) {
              let data1 = data.slot;
              const _errs4 = errors;
              if (errors === _errs4) {
                if (typeof data1 === 'string') {
                  if (!pattern9.test(data1)) {
                    validate27.errors = [
                      {
                        instancePath: instancePath + '/slot',
                        schemaPath: '#/properties/slot/pattern',
                        keyword: 'pattern',
                        params: { pattern: '^[a-z]+$' },
                        message: 'must match pattern "' + '^[a-z]+$' + '"',
                      },
                    ];
                    return false;
                  }
                } else {
                  validate27.errors = [
                    {
                      instancePath: instancePath + '/slot',
                      schemaPath: '#/properties/slot/type',
                      keyword: 'type',
                      params: { type: 'string' },
                      message: 'must be string',
                    },
                  ];
                  return false;
                }
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.variant !== undefined) {
                let data2 = data.variant;
                const _errs6 = errors;
                if (errors === _errs6) {
                  if (typeof data2 === 'string') {
                    if (!pattern6.test(data2)) {
                      validate27.errors = [
                        {
                          instancePath: instancePath + '/variant',
                          schemaPath: '#/properties/variant/pattern',
                          keyword: 'pattern',
                          params: { pattern: '^[a-z]$' },
                          message: 'must match pattern "' + '^[a-z]$' + '"',
                        },
                      ];
                      return false;
                    }
                  } else {
                    validate27.errors = [
                      {
                        instancePath: instancePath + '/variant',
                        schemaPath: '#/properties/variant/type',
                        keyword: 'type',
                        params: { type: 'string' },
                        message: 'must be string',
                      },
                    ];
                    return false;
                  }
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.at !== undefined) {
                  let data3 = data.at;
                  const _errs8 = errors;
                  const _errs9 = errors;
                  if (errors === _errs9) {
                    if (Array.isArray(data3)) {
                      if (data3.length > 2) {
                        validate27.errors = [
                          {
                            instancePath: instancePath + '/at',
                            schemaPath: '#/$defs/metres/maxItems',
                            keyword: 'maxItems',
                            params: { limit: 2 },
                            message: 'must NOT have more than 2 items',
                          },
                        ];
                        return false;
                      } else {
                        if (data3.length < 2) {
                          validate27.errors = [
                            {
                              instancePath: instancePath + '/at',
                              schemaPath: '#/$defs/metres/minItems',
                              keyword: 'minItems',
                              params: { limit: 2 },
                              message: 'must NOT have fewer than 2 items',
                            },
                          ];
                          return false;
                        } else {
                          var valid2 = true;
                          const len0 = data3.length;
                          for (let i0 = 0; i0 < len0; i0++) {
                            let data4 = data3[i0];
                            const _errs11 = errors;
                            if (!(typeof data4 == 'number' && isFinite(data4))) {
                              validate27.errors = [
                                {
                                  instancePath: instancePath + '/at/' + i0,
                                  schemaPath: '#/$defs/metres/items/type',
                                  keyword: 'type',
                                  params: { type: 'number' },
                                  message: 'must be number',
                                },
                              ];
                              return false;
                            }
                            var valid2 = _errs11 === errors;
                            if (!valid2) {
                              break;
                            }
                          }
                        }
                      }
                    } else {
                      validate27.errors = [
                        {
                          instancePath: instancePath + '/at',
                          schemaPath: '#/$defs/metres/type',
                          keyword: 'type',
                          params: { type: 'array' },
                          message: 'must be array',
                        },
                      ];
                      return false;
                    }
                  }
                  var valid0 = _errs8 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.facing !== undefined) {
                    let data5 = data.facing;
                    const _errs13 = errors;
                    if (!(
                      data5 === 'north' ||
                      data5 === 'south' ||
                      data5 === 'east' ||
                      data5 === 'west'
                    )) {
                      validate27.errors = [
                        {
                          instancePath: instancePath + '/facing',
                          schemaPath: '#/$defs/facing/enum',
                          keyword: 'enum',
                          params: { allowedValues: schema35.enum },
                          message: 'must be equal to one of the allowed values',
                        },
                      ];
                      return false;
                    }
                    var valid0 = _errs13 === errors;
                  } else {
                    var valid0 = true;
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate27.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate27.errors = vErrors;
  return errors === 0;
}
validate27.evaluated = { props: true, dynamicProps: false, dynamicItems: false };

function validate26(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data, dynamicAnchors = {} } = {},
) {
  let vErrors = null;
  let errors = 0;
  const evaluated0 = validate26.evaluated;
  if (evaluated0.dynamicProps) {
    evaluated0.props = undefined;
  }
  if (evaluated0.dynamicItems) {
    evaluated0.items = undefined;
  }
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.id === undefined && (missing0 = 'id')) ||
        (data.cell === undefined && (missing0 = 'cell')) ||
        (data.facing === undefined && (missing0 = 'facing'))
      ) {
        validate26.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(
            key0 === 'id' ||
            key0 === 'cell' ||
            key0 === 'facing' ||
            key0 === 'kind' ||
            key0 === 'shop' ||
            key0 === 'storeys' ||
            key0 === 'roof' ||
            key0 === 'props'
          )) {
            validate26.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== undefined) {
            let data0 = data.id;
            const _errs2 = errors;
            if (errors === _errs2) {
              if (typeof data0 === 'string') {
                if (!pattern4.test(data0)) {
                  validate26.errors = [
                    {
                      instancePath: instancePath + '/id',
                      schemaPath: '#/properties/id/pattern',
                      keyword: 'pattern',
                      params: { pattern: '^[a-z0-9-]+$' },
                      message: 'must match pattern "' + '^[a-z0-9-]+$' + '"',
                    },
                  ];
                  return false;
                }
              } else {
                validate26.errors = [
                  {
                    instancePath: instancePath + '/id',
                    schemaPath: '#/properties/id/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  },
                ];
                return false;
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.cell !== undefined) {
              let data1 = data.cell;
              const _errs4 = errors;
              const _errs5 = errors;
              if (errors === _errs5) {
                if (Array.isArray(data1)) {
                  if (data1.length > 2) {
                    validate26.errors = [
                      {
                        instancePath: instancePath + '/cell',
                        schemaPath: '#/$defs/cell/maxItems',
                        keyword: 'maxItems',
                        params: { limit: 2 },
                        message: 'must NOT have more than 2 items',
                      },
                    ];
                    return false;
                  } else {
                    if (data1.length < 2) {
                      validate26.errors = [
                        {
                          instancePath: instancePath + '/cell',
                          schemaPath: '#/$defs/cell/minItems',
                          keyword: 'minItems',
                          params: { limit: 2 },
                          message: 'must NOT have fewer than 2 items',
                        },
                      ];
                      return false;
                    } else {
                      var valid2 = true;
                      const len0 = data1.length;
                      for (let i0 = 0; i0 < len0; i0++) {
                        let data2 = data1[i0];
                        const _errs7 = errors;
                        if (!(
                          typeof data2 == 'number' &&
                          !(data2 % 1) &&
                          !isNaN(data2) &&
                          isFinite(data2)
                        )) {
                          validate26.errors = [
                            {
                              instancePath: instancePath + '/cell/' + i0,
                              schemaPath: '#/$defs/cell/items/type',
                              keyword: 'type',
                              params: { type: 'integer' },
                              message: 'must be integer',
                            },
                          ];
                          return false;
                        }
                        if (errors === _errs7) {
                          if (typeof data2 == 'number' && isFinite(data2)) {
                            if (data2 < 0 || isNaN(data2)) {
                              validate26.errors = [
                                {
                                  instancePath: instancePath + '/cell/' + i0,
                                  schemaPath: '#/$defs/cell/items/minimum',
                                  keyword: 'minimum',
                                  params: { comparison: '>=', limit: 0 },
                                  message: 'must be >= 0',
                                },
                              ];
                              return false;
                            }
                          }
                        }
                        var valid2 = _errs7 === errors;
                        if (!valid2) {
                          break;
                        }
                      }
                    }
                  }
                } else {
                  validate26.errors = [
                    {
                      instancePath: instancePath + '/cell',
                      schemaPath: '#/$defs/cell/type',
                      keyword: 'type',
                      params: { type: 'array' },
                      message: 'must be array',
                    },
                  ];
                  return false;
                }
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.facing !== undefined) {
                let data3 = data.facing;
                const _errs9 = errors;
                if (!(
                  data3 === 'north' ||
                  data3 === 'south' ||
                  data3 === 'east' ||
                  data3 === 'west'
                )) {
                  validate26.errors = [
                    {
                      instancePath: instancePath + '/facing',
                      schemaPath: '#/$defs/facing/enum',
                      keyword: 'enum',
                      params: { allowedValues: schema35.enum },
                      message: 'must be equal to one of the allowed values',
                    },
                  ];
                  return false;
                }
                var valid0 = _errs9 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.kind !== undefined) {
                  let data4 = data.kind;
                  const _errs11 = errors;
                  if (!(data4 === 'shop' || data4 === 'empty')) {
                    validate26.errors = [
                      {
                        instancePath: instancePath + '/kind',
                        schemaPath: '#/properties/kind/enum',
                        keyword: 'enum',
                        params: { allowedValues: schema39.properties.kind.enum },
                        message: 'must be equal to one of the allowed values',
                      },
                    ];
                    return false;
                  }
                  var valid0 = _errs11 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.shop !== undefined) {
                    const _errs12 = errors;
                    if (typeof data.shop !== 'string') {
                      validate26.errors = [
                        {
                          instancePath: instancePath + '/shop',
                          schemaPath: '#/properties/shop/type',
                          keyword: 'type',
                          params: { type: 'string' },
                          message: 'must be string',
                        },
                      ];
                      return false;
                    }
                    var valid0 = _errs12 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.storeys !== undefined) {
                      let data6 = data.storeys;
                      const _errs14 = errors;
                      if (errors === _errs14) {
                        if (Array.isArray(data6)) {
                          var valid4 = true;
                          const len1 = data6.length;
                          for (let i1 = 0; i1 < len1; i1++) {
                            let data7 = data6[i1];
                            const _errs16 = errors;
                            if (errors === _errs16) {
                              if (typeof data7 === 'string') {
                                if (!pattern6.test(data7)) {
                                  validate26.errors = [
                                    {
                                      instancePath: instancePath + '/storeys/' + i1,
                                      schemaPath: '#/properties/storeys/items/pattern',
                                      keyword: 'pattern',
                                      params: { pattern: '^[a-z]$' },
                                      message: 'must match pattern "' + '^[a-z]$' + '"',
                                    },
                                  ];
                                  return false;
                                }
                              } else {
                                validate26.errors = [
                                  {
                                    instancePath: instancePath + '/storeys/' + i1,
                                    schemaPath: '#/properties/storeys/items/type',
                                    keyword: 'type',
                                    params: { type: 'string' },
                                    message: 'must be string',
                                  },
                                ];
                                return false;
                              }
                            }
                            var valid4 = _errs16 === errors;
                            if (!valid4) {
                              break;
                            }
                          }
                        } else {
                          validate26.errors = [
                            {
                              instancePath: instancePath + '/storeys',
                              schemaPath: '#/properties/storeys/type',
                              keyword: 'type',
                              params: { type: 'array' },
                              message: 'must be array',
                            },
                          ];
                          return false;
                        }
                      }
                      var valid0 = _errs14 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.roof !== undefined) {
                        let data8 = data.roof;
                        const _errs18 = errors;
                        if (errors === _errs18) {
                          if (typeof data8 === 'string') {
                            if (!pattern6.test(data8)) {
                              validate26.errors = [
                                {
                                  instancePath: instancePath + '/roof',
                                  schemaPath: '#/properties/roof/pattern',
                                  keyword: 'pattern',
                                  params: { pattern: '^[a-z]$' },
                                  message: 'must match pattern "' + '^[a-z]$' + '"',
                                },
                              ];
                              return false;
                            }
                          } else {
                            validate26.errors = [
                              {
                                instancePath: instancePath + '/roof',
                                schemaPath: '#/properties/roof/type',
                                keyword: 'type',
                                params: { type: 'string' },
                                message: 'must be string',
                              },
                            ];
                            return false;
                          }
                        }
                        var valid0 = _errs18 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.props !== undefined) {
                          let data9 = data.props;
                          const _errs20 = errors;
                          if (errors === _errs20) {
                            if (Array.isArray(data9)) {
                              var valid5 = true;
                              const len2 = data9.length;
                              for (let i2 = 0; i2 < len2; i2++) {
                                const _errs22 = errors;
                                if (
                                  !validate27(data9[i2], {
                                    instancePath: instancePath + '/props/' + i2,
                                    parentData: data9,
                                    parentDataProperty: i2,
                                    rootData,
                                    dynamicAnchors,
                                  })
                                ) {
                                  vErrors =
                                    vErrors === null
                                      ? validate27.errors
                                      : vErrors.concat(validate27.errors);
                                  errors = vErrors.length;
                                }
                                var valid5 = _errs22 === errors;
                                if (!valid5) {
                                  break;
                                }
                              }
                            } else {
                              validate26.errors = [
                                {
                                  instancePath: instancePath + '/props',
                                  schemaPath: '#/properties/props/type',
                                  keyword: 'type',
                                  params: { type: 'array' },
                                  message: 'must be array',
                                },
                              ];
                              return false;
                            }
                          }
                          var valid0 = _errs20 === errors;
                        } else {
                          var valid0 = true;
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate26.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate26.errors = vErrors;
  return errors === 0;
}
validate26.evaluated = { props: true, dynamicProps: false, dynamicItems: false };

function validate21(
  data,
  { instancePath = '', parentData, parentDataProperty, rootData = data, dynamicAnchors = {} } = {},
) {
  /*# sourceURL="https://netverse3d.github.io/contracts/world/v1/street-block.schema.json" */ let vErrors =
    null;
  let errors = 0;
  const evaluated0 = validate21.evaluated;
  if (evaluated0.dynamicProps) {
    evaluated0.props = undefined;
  }
  if (evaluated0.dynamicItems) {
    evaluated0.items = undefined;
  }
  if (errors === 0) {
    if (data && typeof data == 'object' && !Array.isArray(data)) {
      let missing0;
      if (
        (data.id === undefined && (missing0 = 'id')) ||
        (data.name === undefined && (missing0 = 'name')) ||
        (data.cells === undefined && (missing0 = 'cells')) ||
        (data.roads === undefined && (missing0 = 'roads')) ||
        (data.lots === undefined && (missing0 = 'lots'))
      ) {
        validate21.errors = [
          {
            instancePath,
            schemaPath: '#/required',
            keyword: 'required',
            params: { missingProperty: missing0 },
            message: "must have required property '" + missing0 + "'",
          },
        ];
        return false;
      } else {
        const _errs1 = errors;
        for (const key0 in data) {
          if (!(
            key0 === 'id' ||
            key0 === 'name' ||
            key0 === 'cells' ||
            key0 === 'roads' ||
            key0 === 'sidewalks' ||
            key0 === 'lots' ||
            key0 === 'props' ||
            key0 === 'variants'
          )) {
            validate21.errors = [
              {
                instancePath,
                schemaPath: '#/additionalProperties',
                keyword: 'additionalProperties',
                params: { additionalProperty: key0 },
                message: 'must NOT have additional properties',
              },
            ];
            return false;
            break;
          }
        }
        if (_errs1 === errors) {
          if (data.id !== undefined) {
            let data0 = data.id;
            const _errs2 = errors;
            if (errors === _errs2) {
              if (typeof data0 === 'string') {
                if (!pattern4.test(data0)) {
                  validate21.errors = [
                    {
                      instancePath: instancePath + '/id',
                      schemaPath: '#/properties/id/pattern',
                      keyword: 'pattern',
                      params: { pattern: '^[a-z0-9-]+$' },
                      message: 'must match pattern "' + '^[a-z0-9-]+$' + '"',
                    },
                  ];
                  return false;
                }
              } else {
                validate21.errors = [
                  {
                    instancePath: instancePath + '/id',
                    schemaPath: '#/properties/id/type',
                    keyword: 'type',
                    params: { type: 'string' },
                    message: 'must be string',
                  },
                ];
                return false;
              }
            }
            var valid0 = _errs2 === errors;
          } else {
            var valid0 = true;
          }
          if (valid0) {
            if (data.name !== undefined) {
              let data1 = data.name;
              const _errs4 = errors;
              if (errors === _errs4) {
                if (typeof data1 === 'string') {
                  if (func1(data1) < 1) {
                    validate21.errors = [
                      {
                        instancePath: instancePath + '/name',
                        schemaPath: '#/properties/name/minLength',
                        keyword: 'minLength',
                        params: { limit: 1 },
                        message: 'must NOT have fewer than 1 characters',
                      },
                    ];
                    return false;
                  }
                } else {
                  validate21.errors = [
                    {
                      instancePath: instancePath + '/name',
                      schemaPath: '#/properties/name/type',
                      keyword: 'type',
                      params: { type: 'string' },
                      message: 'must be string',
                    },
                  ];
                  return false;
                }
              }
              var valid0 = _errs4 === errors;
            } else {
              var valid0 = true;
            }
            if (valid0) {
              if (data.cells !== undefined) {
                let data2 = data.cells;
                const _errs6 = errors;
                if (errors === _errs6) {
                  if (Array.isArray(data2)) {
                    if (data2.length > 2) {
                      validate21.errors = [
                        {
                          instancePath: instancePath + '/cells',
                          schemaPath: '#/properties/cells/maxItems',
                          keyword: 'maxItems',
                          params: { limit: 2 },
                          message: 'must NOT have more than 2 items',
                        },
                      ];
                      return false;
                    } else {
                      if (data2.length < 2) {
                        validate21.errors = [
                          {
                            instancePath: instancePath + '/cells',
                            schemaPath: '#/properties/cells/minItems',
                            keyword: 'minItems',
                            params: { limit: 2 },
                            message: 'must NOT have fewer than 2 items',
                          },
                        ];
                        return false;
                      } else {
                        var valid1 = true;
                        const len0 = data2.length;
                        for (let i0 = 0; i0 < len0; i0++) {
                          let data3 = data2[i0];
                          const _errs8 = errors;
                          if (!(
                            typeof data3 == 'number' &&
                            !(data3 % 1) &&
                            !isNaN(data3) &&
                            isFinite(data3)
                          )) {
                            validate21.errors = [
                              {
                                instancePath: instancePath + '/cells/' + i0,
                                schemaPath: '#/properties/cells/items/type',
                                keyword: 'type',
                                params: { type: 'integer' },
                                message: 'must be integer',
                              },
                            ];
                            return false;
                          }
                          if (errors === _errs8) {
                            if (typeof data3 == 'number' && isFinite(data3)) {
                              if (data3 < 1 || isNaN(data3)) {
                                validate21.errors = [
                                  {
                                    instancePath: instancePath + '/cells/' + i0,
                                    schemaPath: '#/properties/cells/items/minimum',
                                    keyword: 'minimum',
                                    params: { comparison: '>=', limit: 1 },
                                    message: 'must be >= 1',
                                  },
                                ];
                                return false;
                              }
                            }
                          }
                          var valid1 = _errs8 === errors;
                          if (!valid1) {
                            break;
                          }
                        }
                      }
                    }
                  } else {
                    validate21.errors = [
                      {
                        instancePath: instancePath + '/cells',
                        schemaPath: '#/properties/cells/type',
                        keyword: 'type',
                        params: { type: 'array' },
                        message: 'must be array',
                      },
                    ];
                    return false;
                  }
                }
                var valid0 = _errs6 === errors;
              } else {
                var valid0 = true;
              }
              if (valid0) {
                if (data.roads !== undefined) {
                  let data4 = data.roads;
                  const _errs10 = errors;
                  if (errors === _errs10) {
                    if (Array.isArray(data4)) {
                      var valid2 = true;
                      const len1 = data4.length;
                      for (let i1 = 0; i1 < len1; i1++) {
                        const _errs12 = errors;
                        if (
                          !validate22(data4[i1], {
                            instancePath: instancePath + '/roads/' + i1,
                            parentData: data4,
                            parentDataProperty: i1,
                            rootData,
                            dynamicAnchors,
                          })
                        ) {
                          vErrors =
                            vErrors === null
                              ? validate22.errors
                              : vErrors.concat(validate22.errors);
                          errors = vErrors.length;
                        }
                        var valid2 = _errs12 === errors;
                        if (!valid2) {
                          break;
                        }
                      }
                    } else {
                      validate21.errors = [
                        {
                          instancePath: instancePath + '/roads',
                          schemaPath: '#/properties/roads/type',
                          keyword: 'type',
                          params: { type: 'array' },
                          message: 'must be array',
                        },
                      ];
                      return false;
                    }
                  }
                  var valid0 = _errs10 === errors;
                } else {
                  var valid0 = true;
                }
                if (valid0) {
                  if (data.sidewalks !== undefined) {
                    let data6 = data.sidewalks;
                    const _errs13 = errors;
                    if (errors === _errs13) {
                      if (Array.isArray(data6)) {
                        var valid3 = true;
                        const len2 = data6.length;
                        for (let i2 = 0; i2 < len2; i2++) {
                          const _errs15 = errors;
                          if (
                            !validate24(data6[i2], {
                              instancePath: instancePath + '/sidewalks/' + i2,
                              parentData: data6,
                              parentDataProperty: i2,
                              rootData,
                              dynamicAnchors,
                            })
                          ) {
                            vErrors =
                              vErrors === null
                                ? validate24.errors
                                : vErrors.concat(validate24.errors);
                            errors = vErrors.length;
                          }
                          var valid3 = _errs15 === errors;
                          if (!valid3) {
                            break;
                          }
                        }
                      } else {
                        validate21.errors = [
                          {
                            instancePath: instancePath + '/sidewalks',
                            schemaPath: '#/properties/sidewalks/type',
                            keyword: 'type',
                            params: { type: 'array' },
                            message: 'must be array',
                          },
                        ];
                        return false;
                      }
                    }
                    var valid0 = _errs13 === errors;
                  } else {
                    var valid0 = true;
                  }
                  if (valid0) {
                    if (data.lots !== undefined) {
                      let data8 = data.lots;
                      const _errs16 = errors;
                      if (errors === _errs16) {
                        if (Array.isArray(data8)) {
                          var valid4 = true;
                          const len3 = data8.length;
                          for (let i3 = 0; i3 < len3; i3++) {
                            const _errs18 = errors;
                            if (
                              !validate26(data8[i3], {
                                instancePath: instancePath + '/lots/' + i3,
                                parentData: data8,
                                parentDataProperty: i3,
                                rootData,
                                dynamicAnchors,
                              })
                            ) {
                              vErrors =
                                vErrors === null
                                  ? validate26.errors
                                  : vErrors.concat(validate26.errors);
                              errors = vErrors.length;
                            }
                            var valid4 = _errs18 === errors;
                            if (!valid4) {
                              break;
                            }
                          }
                        } else {
                          validate21.errors = [
                            {
                              instancePath: instancePath + '/lots',
                              schemaPath: '#/properties/lots/type',
                              keyword: 'type',
                              params: { type: 'array' },
                              message: 'must be array',
                            },
                          ];
                          return false;
                        }
                      }
                      var valid0 = _errs16 === errors;
                    } else {
                      var valid0 = true;
                    }
                    if (valid0) {
                      if (data.props !== undefined) {
                        let data10 = data.props;
                        const _errs19 = errors;
                        if (errors === _errs19) {
                          if (Array.isArray(data10)) {
                            var valid5 = true;
                            const len4 = data10.length;
                            for (let i4 = 0; i4 < len4; i4++) {
                              const _errs21 = errors;
                              if (
                                !validate27(data10[i4], {
                                  instancePath: instancePath + '/props/' + i4,
                                  parentData: data10,
                                  parentDataProperty: i4,
                                  rootData,
                                  dynamicAnchors,
                                })
                              ) {
                                vErrors =
                                  vErrors === null
                                    ? validate27.errors
                                    : vErrors.concat(validate27.errors);
                                errors = vErrors.length;
                              }
                              var valid5 = _errs21 === errors;
                              if (!valid5) {
                                break;
                              }
                            }
                          } else {
                            validate21.errors = [
                              {
                                instancePath: instancePath + '/props',
                                schemaPath: '#/properties/props/type',
                                keyword: 'type',
                                params: { type: 'array' },
                                message: 'must be array',
                              },
                            ];
                            return false;
                          }
                        }
                        var valid0 = _errs19 === errors;
                      } else {
                        var valid0 = true;
                      }
                      if (valid0) {
                        if (data.variants !== undefined) {
                          let data12 = data.variants;
                          const _errs22 = errors;
                          if (errors === _errs22) {
                            if (data12 && typeof data12 == 'object' && !Array.isArray(data12)) {
                              for (const key1 in data12) {
                                let data13 = data12[key1];
                                const _errs25 = errors;
                                if (errors === _errs25) {
                                  if (typeof data13 === 'string') {
                                    if (!pattern6.test(data13)) {
                                      validate21.errors = [
                                        {
                                          instancePath:
                                            instancePath +
                                            '/variants/' +
                                            key1.replace(/~/g, '~0').replace(/\//g, '~1'),
                                          schemaPath:
                                            '#/properties/variants/additionalProperties/pattern',
                                          keyword: 'pattern',
                                          params: { pattern: '^[a-z]$' },
                                          message: 'must match pattern "' + '^[a-z]$' + '"',
                                        },
                                      ];
                                      return false;
                                    }
                                  } else {
                                    validate21.errors = [
                                      {
                                        instancePath:
                                          instancePath +
                                          '/variants/' +
                                          key1.replace(/~/g, '~0').replace(/\//g, '~1'),
                                        schemaPath:
                                          '#/properties/variants/additionalProperties/type',
                                        keyword: 'type',
                                        params: { type: 'string' },
                                        message: 'must be string',
                                      },
                                    ];
                                    return false;
                                  }
                                }
                                var valid6 = _errs25 === errors;
                                if (!valid6) {
                                  break;
                                }
                              }
                            } else {
                              validate21.errors = [
                                {
                                  instancePath: instancePath + '/variants',
                                  schemaPath: '#/properties/variants/type',
                                  keyword: 'type',
                                  params: { type: 'object' },
                                  message: 'must be object',
                                },
                              ];
                              return false;
                            }
                          }
                          var valid0 = _errs22 === errors;
                        } else {
                          var valid0 = true;
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    } else {
      validate21.errors = [
        {
          instancePath,
          schemaPath: '#/type',
          keyword: 'type',
          params: { type: 'object' },
          message: 'must be object',
        },
      ];
      return false;
    }
  }
  validate21.errors = vErrors;
  return errors === 0;
}
validate21.evaluated = { props: true, dynamicProps: false, dynamicItems: false };
