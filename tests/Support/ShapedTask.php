<?php

namespace Neura\Kit\Tests\Support;

use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;

class ShapedTask extends Model
{
    protected $table = 'tasks';

    protected $guarded = [];

    protected function id(): Attribute
    {
        return Attribute::get(fn ($value) => "T{$value}");
    }
}
