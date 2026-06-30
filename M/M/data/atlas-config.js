const atlasConfig = {
  modeFilters: [
    {
      key: 'gender',
      label: '按性别',
      range: '女子服饰、男子服饰、通用服饰'
    },
    {
      key: 'identity',
      label: '按身份',
      range: '日常常服、礼仪服饰、官服外搭'
    },
    {
      key: 'scene',
      label: '按场景',
      range: '日常、礼仪、婚礼、祭祀'
    },
    {
      key: 'type',
      label: '按类型',
      range: '裙装、套装、外衣、外搭'
    },
    {
      key: 'detail',
      label: '按细节',
      range: '裙门、领型、补子、纹样'
    }
  ],
  categoryFilters: [
    {
      key: 'all',
      label: '全部'
    },
    {
      key: 'female',
      label: '女子服饰'
    },
    {
      key: 'male',
      label: '男子服饰'
    },
    {
      key: 'universal',
      label: '通用服饰'
    }
  ]
}

module.exports = {
  atlasConfig
}
